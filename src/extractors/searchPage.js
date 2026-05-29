import { SELECTORS, INDEED_BASE } from '../config.js';

export async function extractSearchStubs(page) {
  return page.$$eval(
    SELECTORS.JOB_CARD,
    (cards, { selectors, base }) => cards.map(card => {
      const jk = card.getAttribute('data-jk');
      const titleEl = card.querySelector(selectors.CARD_TITLE);
      const companyEl = card.querySelector(selectors.CARD_COMPANY);
      const locationEl = card.querySelector(selectors.CARD_LOCATION);
      const dateEl = card.querySelector(selectors.CARD_DATE);
      return {
        id: jk,
        url: jk ? `${base}/viewjob?jk=${jk}` : null,
        title: titleEl?.innerText?.trim() ?? null,
        company: companyEl?.innerText?.trim() ?? null,
        location: locationEl?.innerText?.trim() ?? null,
        posted: dateEl?.innerText?.trim() ?? null,
      };
    }).filter(j => j.id),
    { selectors: SELECTORS, base: INDEED_BASE }
  );
}

export async function hasNextPage(page) {
  const btn = await page.$(SELECTORS.NEXT_BUTTON);
  if (!btn) return false;
  const disabled = await btn.getAttribute('aria-disabled');
  return disabled !== 'true';
}
