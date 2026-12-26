(function (global) {
  const getLocale = () => {
    const docLang = document.documentElement.lang;
    return docLang || navigator.language || 'en-GB';
  };

  const formatDateRange = (start, end) => {
    if (!start) return '';
    const startDate = new Date(start);
    const endDate = new Date(end || start);
    if (Number.isNaN(startDate.getTime())) return '';
    const locale = getLocale();
    const sameDay = start === end || startDate.toDateString() === endDate.toDateString();
    const monthFormatter = new Intl.DateTimeFormat(locale, { month: 'short' });
    const dayFormatter = new Intl.DateTimeFormat(locale, { day: 'numeric' });
    const yearFormatter = new Intl.DateTimeFormat(locale, { year: 'numeric' });
    const startMonth = monthFormatter.format(startDate);
    const startDay = dayFormatter.format(startDate);
    const startYear = yearFormatter.format(startDate);

    if (sameDay) {
      return `${startDay} ${startMonth} ${startYear}`;
    }

    const endMonth = monthFormatter.format(endDate);
    const endDay = dayFormatter.format(endDate);
    const endYear = yearFormatter.format(endDate);

    if (startYear === endYear && startMonth === endMonth) {
      return `${startDay}-${endDay} ${startMonth} ${startYear}`;
    }

    if (startYear === endYear) {
      return `${startDay} ${startMonth}-${endDay} ${endMonth} ${startYear}`;
    }

    return `${startDay} ${startMonth} ${startYear}-${endDay} ${endMonth} ${endYear}`;
  };

  const formatCurrency = (amount, currency) => {
    if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '';
    const locale = getLocale();
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currency || 'EUR',
        maximumFractionDigits: 0
      }).format(Number(amount));
    } catch (error) {
      return `${amount}`;
    }
  };

  const formatMonthYear = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(getLocale(), { year: 'numeric', month: 'short' }).format(date);
  };

  const OWNER_PATTERN = /^(edoardo|e\.)\s+vicentini$/i;
  const CONFERENCE_PATTERN = /conference|congress|frontiers in optics|symposium|sensing/i;

  const escapeHtml = (value) => String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const formatAuthorsHtml = (authors) => (Array.isArray(authors) ? authors : [])
    .map((name) => (OWNER_PATTERN.test(String(name).trim())
      ? `<strong class="author-self">${escapeHtml(name)}</strong>`
      : escapeHtml(name)))
    .join(', ');

  const getPublicationType = (pub) => {
    const doi = String(pub.doi || '').toLowerCase();
    if (!doi) return 'Other';
    if (doi.includes('zenodo')) return 'Software & data';
    if (doi.includes('arxiv')) return 'Preprint';
    if (CONFERENCE_PATTERN.test(pub.journal || '') || doi.includes('epjconf')) return 'Conference paper';
    return 'Journal article';
  };

  // publications.json is generated, so display fixes are applied here.
  const preparePublications = (items, overrides) => (items || []).map((pub) => {
    const fixes = (overrides || {})[String(pub.doi || '').toLowerCase()] || {};
    const merged = { ...pub, ...fixes };
    if (String(pub.doi || '').includes('zenodo')) merged.journal = 'Zenodo';
    const pages = String(merged.pages || '').split('-');
    if (pages.length === 2 && pages[0] === pages[1]) merged.pages = pages[0];
    merged.type = merged.type || getPublicationType(merged);
    return merged;
  });

  global.FormatUtil = {
    formatDateRange,
    formatCurrency,
    formatMonthYear,
    formatAuthorsHtml,
    preparePublications
  };
})(window);
