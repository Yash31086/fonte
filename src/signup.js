const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY;
const nativeFetch = window.fetch.bind(window);
const web3FormsEndpoint = "https://api.web3forms.com/submit";
const signupCollection = "fonte_signups";
const signupRecords = new Map();

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function responseJson(response) {
  try {
    return await response.clone().json();
  } catch {
    return null;
  }
}

async function sendEmailNotification(email) {
  if (!accessKey) {
    throw new Error("Web3Forms is not configured. Set VITE_WEB3FORMS_ACCESS_KEY before building.");
  }

  const response = await nativeFetch(web3FormsEndpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      access_key: accessKey,
      email,
      subject: "New FONTE early access signup",
      from_name: "FONTE",
      message: `New early access signup: ${email}`,
    }),
  });
  const result = await responseJson(response);
  if (!response.ok || result?.success !== true) {
    throw new Error(result?.message || `Web3Forms request failed (${response.status}).`);
  }
}

function fallbackRecord(email, record) {
  const savedRecord = record || {
    id: window.crypto.randomUUID(),
    value: { email },
    created_at: new Date().toISOString(),
  };
  signupRecords.set(email.toLowerCase(), savedRecord);
  return savedRecord;
}

function getActionRequest(input, init) {
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (method !== "POST" || typeof init?.body !== "string") return null;

  const url = new URL(typeof input === "string" ? input : input.url, window.location.href);
  if (url.origin !== window.location.origin || !url.pathname.endsWith("/actions")) return null;

  try {
    const request = JSON.parse(init.body);
    if (request.args?.collection !== signupCollection) return null;
    if (request.action !== "records.create" && request.action !== "records.list") return null;
    return request;
  } catch {
    return null;
  }
}

window.fetch = async (input, init) => {
  const actionRequest = getActionRequest(input, init);
  if (!actionRequest) return nativeFetch(input, init);

  if (actionRequest.action === "records.list") {
    return jsonResponse({ data: { records: [...signupRecords.values()] } });
  }

  const email = actionRequest.args?.value?.email;
  if (typeof email !== "string" || !email.trim()) {
    throw new Error("A valid email address is required.");
  }
  const normalizedEmail = email.trim().toLowerCase();
  const idempotencyKey = actionRequest.args?.idempotency_key;
  const existingRecord = typeof idempotencyKey === "string"
    ? [...signupRecords.values()].find(record => record.idempotency_key === idempotencyKey)
    : null;
  if (existingRecord) return jsonResponse({ data: existingRecord });

  const [storeResult, notificationResult] = await Promise.allSettled([
    nativeFetch(input, init).then(async response => ({
      response,
      body: await responseJson(response),
    })),
    sendEmailNotification(normalizedEmail),
  ]);

  const stored = storeResult.status === "fulfilled"
    && storeResult.value.response.ok
    && !storeResult.value.body?.error
    && storeResult.value.body?.data;
  if (stored) {
    fallbackRecord(normalizedEmail, {
      ...storeResult.value.body.data,
      idempotency_key: idempotencyKey,
    });
    if (notificationResult.status === "rejected") {
      console.error("The signup was saved, but its Web3Forms email notification failed.", notificationResult.reason);
    }
    return storeResult.value.response;
  }

  if (notificationResult.status === "fulfilled") {
    const record = fallbackRecord(normalizedEmail, {
      id: window.crypto.randomUUID(),
      value: { email: normalizedEmail },
      created_at: new Date().toISOString(),
      idempotency_key: idempotencyKey,
    });
    if (storeResult.status === "rejected") {
      console.warn("The signup was sent through Web3Forms, but the site record store is unavailable.", storeResult.reason);
    } else {
      console.warn("The signup was sent through Web3Forms, but the site record store rejected it.", storeResult.value.body?.error);
    }
    return jsonResponse({ data: record });
  }

  const storageError = storeResult.status === "rejected"
    ? storeResult.reason
    : new Error(storeResult.value.body?.error || `Signup storage failed (${storeResult.value.response.status}).`);
  const notificationMessage = notificationResult.reason instanceof Error
    ? notificationResult.reason.message
    : String(notificationResult.reason);
  const storageMessage = storageError instanceof Error ? storageError.message : String(storageError);
  throw new Error(
    `Web3Forms: ${notificationMessage} Signup storage: ${storageMessage}`,
  );
};

