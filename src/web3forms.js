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

const root = document.getElementById("root");
if (root) {
  const launchCopy = [
    {
      size: "500",
      unit: "mL",
      note: "EVERYDAY CARRY",
      description: "Easy to carry for commutes, workouts, and everyday errands.",
    },
    {
      size: "1",
      unit: "L",
      note: "THE EVERYDAY BOTTLE",
      description: "A bigger everyday bottle for workdays, travel, and time outdoors.",
    },
    {
      size: "20",
      unit: "L CAN",
      note: "HOME & OFFICE",
      description: "A large-format water can for home, office, or shared spaces.",
    },
  ];
  const launchDescription = "FONTE Himalayan Spring Water is coming soon. Sign up for a launch-day update.";

  const updateSiteUi = () => {
    root.querySelectorAll("footer button, [aria-label='Signup owner view']").forEach(element => element.remove());

    const heroHeading = root.querySelector("main > section h1");
    const launchLabel = heroHeading?.previousElementSibling;
    const launchLabelText = [...(launchLabel?.childNodes || [])].find(node => node.nodeType === 3);
    if (launchLabelText && launchLabelText.textContent.trim() !== "Launching soon") {
      launchLabelText.textContent = "Launching soon";
    }

    const heroDescription = heroHeading?.nextElementSibling?.querySelector("span");
    if (heroDescription && heroDescription.textContent !== "Pure spring water. Sign up for a launch-day update.") {
      heroDescription.textContent = "Pure spring water. Sign up for a launch-day update.";
    }

    const sizeSection = [...root.querySelectorAll("main section")].find(section =>
      section.querySelector("h2")?.textContent.replace(/\s+/g, " ").trim().startsWith("PICK YOUR"),
    );
    sizeSection?.querySelectorAll("article").forEach((card, index) => {
      const product = launchCopy[index];
      if (!product) return;
      const paragraphs = card.querySelectorAll("p");
      const sizeSpans = paragraphs[1]?.querySelectorAll("span");
      if (sizeSpans?.[0] && sizeSpans[0].textContent !== product.size) {
        sizeSpans[0].textContent = product.size;
      }
      if (sizeSpans?.[1] && sizeSpans[1].textContent !== product.unit) {
        sizeSpans[1].textContent = product.unit;
      }
      if (paragraphs[2] && paragraphs[2].textContent !== product.note) {
        paragraphs[2].textContent = product.note;
      }
      if (paragraphs[3] && paragraphs[3].textContent !== product.description) {
        paragraphs[3].textContent = product.description;
      }
    });

    const mainSections = root.querySelectorAll("main > section");
    const launchSection = mainSections[mainSections.length - 1];
    if (launchSection) {
      const eyebrow = launchSection.querySelector("p");
      if (eyebrow && eyebrow.textContent !== "Launch updates") eyebrow.textContent = "Launch updates";

      const heading = launchSection.querySelector("h2");
      if (heading && heading.textContent !== "GET THE LAUNCHUPDATE.") {
        const lineBreak = document.createElement("br");
        heading.replaceChildren(
          document.createTextNode("GET THE LAUNCH"),
          lineBreak,
          document.createTextNode("UPDATE."),
        );
      }

      const paragraphs = launchSection.querySelectorAll("p");
      const description = paragraphs[1];
      if (description && description.textContent !== "Join the list for a launch-day update from FONTE.") {
        description.textContent = "Join the list for a launch-day update from FONTE.";
      }
    }

    const heroImage = root.querySelector("main > section img");
    if (heroImage?.getAttribute("fetchpriority") !== "high") heroImage?.setAttribute("fetchpriority", "high");
    if (heroImage?.getAttribute("decoding") !== "async") heroImage?.setAttribute("decoding", "async");

    const footerInfo = root.querySelector("footer > div > p:nth-of-type(2)");
    if (!footerInfo || footerInfo.dataset.contactLinks === "true") return;

    const emailLink = document.createElement("a");
    emailLink.href = "mailto:hello@fontebeverages.com";
    emailLink.textContent = "hello@fontebeverages.com";

    const instagramLink = document.createElement("a");
    instagramLink.href = "https://www.instagram.com/fontebeverages?fqnt=aHlvYmhqcHg0ZXdz";
    instagramLink.target = "_blank";
    instagramLink.rel = "noopener noreferrer";
    instagramLink.textContent = "Instagram @fontebeverages";

    footerInfo.dataset.contactLinks = "true";
    footerInfo.replaceChildren(
      document.createTextNode("fontebeverages.com | "),
      emailLink,
      document.createTextNode(" | "),
      instagramLink,
    );
  };
  new MutationObserver(updateSiteUi).observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  updateSiteUi();

  const updateDescription = () => {
    const description = document.querySelector('meta[name="description"]');
    if (description && description.content !== launchDescription) {
      description.content = launchDescription;
    }
  };
  new MutationObserver(updateDescription).observe(document.head, {
    attributes: true,
    subtree: true,
    attributeFilter: ["content"],
  });
  updateDescription();
}
