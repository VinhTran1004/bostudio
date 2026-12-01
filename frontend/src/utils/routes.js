/**
 * @file frontend/src/utils/routes.js
 * @description Sinh đường dẫn thân thiện (Friendly Slug) thống nhất cho toàn bộ trang công khai,
 * tránh lộ khóa chính UUID của services / concepts / photographers trên thanh địa chỉ.
 */

export function serviceUrl(service) {
  if (!service) return "/dich-vu";
  return `/dich-vu/${encodeURIComponent(service.slug || service.id)}`;
}

export function serviceConceptsUrl(service) {
  if (!service) return "/dich-vu";
  return `/dich-vu/${encodeURIComponent(service.slug || service.id)}/concepts`;
}

export function conceptUrl(concept, fallbackServiceKey = "") {
  if (!concept) return "/gallery";
  const svcKey = concept.serviceSlug || fallbackServiceKey || concept.serviceId;
  const conKey = concept.slug || concept.id;
  return `/dich-vu/${encodeURIComponent(svcKey)}/concept/${encodeURIComponent(conKey)}`;
}

export function bookingUrl({ service = null, concept = null, photographer = null, autoPhotographer = false } = {}) {
  const params = new URLSearchParams();
  const svcKey = typeof service === "string" ? service : service?.slug || service?.id;
  const conKey = typeof concept === "string" ? concept : concept?.slug || concept?.id;
  const phoKey = autoPhotographer
    ? "auto"
    : typeof photographer === "string"
    ? photographer
    : photographer?.slug || photographer?.id;

  if (svcKey) params.set("goi", svcKey);
  if (conKey) params.set("concept", conKey);
  if (phoKey) params.set("tho", phoKey);

  const qs = params.toString();
  return qs ? `/dat-lich?${qs}` : "/dat-lich";
}
