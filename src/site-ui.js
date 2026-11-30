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
