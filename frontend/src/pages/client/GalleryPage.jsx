import { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { getConceptRichMeta, LIGHTING_GUIDES, OUTFIT_PALETTES } from "../../data/studioShowcase";
import { conceptUrl, bookingUrl } from "../../utils/routes";
import ConsultationSection from "../../components/common/ConsultationSection";
import {
  X,
  MapPin,
  Home,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Layers,
  Maximize2,
  Sun,
  ArrowUpRight,
  Clock,
  Palette,
} from "lucide-react";

const MASONRY_ASPECTS = ["aspect-[3/4]", "aspect-square", "aspect-[4/5]", "aspect-[4/3]", "aspect-[3/4]"];

function isOutdoorLocation(location) {
  if (!location) return false;
  const s = String(location).toLowerCase();
  return s.includes("ngoại cảnh") || s.includes("ngoai canh") || s.includes("outdoor") || s.includes("hà nội");
}

function stripChupPrefix(name) {
  return String(name || "").replace(/^chụp\s+/i, "");
}

export default function GalleryPage() {
  const [concepts, setConcepts] = useState([]);
  const [services, setServices] = useState([]);
  const [viewMode, setViewMode] = useState("lookbook"); // "lookbook" | "albums"
  const [selectedServiceId, setSelectedServiceId] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL"); // "ALL" | "STUDIO" | "OUTDOOR"
  const [loading, setLoading] = useState(true);
  const [lightboxState, setLightboxState] = useState(null); // { items: [], index: number }

  useEffect(() => {
    Promise.all([axiosClient.get("/api/concepts"), axiosClient.get("/api/services")])
      .then(([conRes, svcRes]) => {
        setConcepts(conRes.data?.data || []);
        setServices(svcRes.data?.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  // Lọc danh sách bộ ảnh (concept) theo chủ đề & bối cảnh
  const filteredAlbums = useMemo(() => {
    return concepts
      .filter((c) => {
        if (selectedServiceId !== "ALL" && c.serviceId !== selectedServiceId) return false;
        const outdoor = isOutdoorLocation(c.location);
        if (locationFilter === "OUTDOOR" && !outdoor) return false;
        if (locationFilter === "STUDIO" && outdoor) return false;
        return true;
      })
      .map((c) => {
        const meta = getConceptRichMeta(c);
        return {
          ...c,
          outdoor: meta.isOutdoor,
          meta,
          photos: meta.gallery.map((url, idx) => ({
            id: `${c.id}-${idx}`,
            url,
            conceptId: c.id,
            conceptSlug: c.slug || c.id,
            serviceId: c.serviceId,
            serviceSlug: c.serviceSlug || c.serviceId,
            conceptName: c.name,
            serviceName: c.serviceName,
            location: c.location,
            lighting: meta.lighting,
            outdoor: meta.isOutdoor,
            caption: idx === 0 ? c.description : `${c.name} — Khung hình #${idx + 1}`,
          })),
        };
      });
  }, [concepts, selectedServiceId, locationFilter]);

  // Danh sách toàn bộ khung hình đơn (khử trùng URL để tường ảnh Masonry luôn đa dạng)
  const lookbookPhotos = useMemo(() => {
    const seenUrls = new Set();
    const list = [];
    for (const album of filteredAlbums) {
      for (const ph of album.photos) {
        if (!ph.url || seenUrls.has(ph.url)) continue;
        seenUrls.add(ph.url);
        list.push(ph);
      }
    }
    return list;
  }, [filteredAlbums]);

  useEffect(() => {
    if (!lightboxState) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setLightboxState(null);
      if (e.key === "ArrowRight") {
        setLightboxState((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxState((prev) =>
          prev ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length } : null
        );
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxState]);

  const activePhoto = lightboxState ? lightboxState.items[lightboxState.index] : null;

  return (
    <div className="min-h-screen bg-studio-bg text-studio-text">
      {/* Phần đầu trang Editorial Portfolio */}
      <section className="bg-studio-cream border-b border-studio-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7 animate-fade-in-up">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-4">
                Ý Tưởng &amp; Bối Cảnh Chụp
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold text-studio-text leading-[1.08] tracking-[-0.02em]">
                Thư Viện Concept{" "}
                <span className="text-studio-dark italic font-normal">Bơ Studio</span>
              </h1>
              <p className="text-studio-muted mt-5 text-base sm:text-lg leading-relaxed max-w-2xl">
                Khám phá các ý tưởng bối cảnh, ánh sáng và bảng màu chỉnh ảnh tại Studio lẫn ngoại cảnh Hà Nội. Bấm vào bất kỳ khung hình nào để xem toàn màn hình hoặc đặt lịch theo concept yêu thích.
              </p>
            </div>

            {/* Bộ chuyển chế độ xem & lọc không gian */}
            <div className="lg:col-span-5 flex flex-col sm:items-end gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-studio-border">
              <div
                className="inline-flex p-1 rounded-full bg-studio-surface border border-studio-border self-start sm:self-end shadow-xs"
                role="group"
                aria-label="Chế độ hiển thị thư viện"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("lookbook")}
                  aria-pressed={viewMode === "lookbook"}
                  className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                    viewMode === "lookbook"
                      ? "bg-studio-dark text-white shadow-xs"
                      : "text-studio-muted hover:text-studio-text"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tường ảnh ({lookbookPhotos.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("albums")}
                  aria-pressed={viewMode === "albums"}
                  className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                    viewMode === "albums"
                      ? "bg-studio-dark text-white shadow-xs"
                      : "text-studio-muted hover:text-studio-text"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Theo từng Concept ({filteredAlbums.length})</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo không gian chụp">
                {[
                  { id: "ALL", label: "Tất cả không gian" },
                  { id: "STUDIO", label: "Tại Studio" },
                  { id: "OUTDOOR", label: "Ngoại cảnh" },
                ].map((loc) => {
                  const active = locationFilter === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setLocationFilter(loc.id)}
                      aria-pressed={active}
                      className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-studio-text text-white"
                          : "bg-studio-surface border border-studio-border text-studio-text hover:border-studio-primary"
                      }`}
                    >
                      {loc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Thanh lọc theo Chủ đề / Gói chụp */}
          <div
            className="mt-8 pt-6 border-t border-studio-border flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Lọc theo chủ đề gói chụp"
          >
            <button
              type="button"
              onClick={() => setSelectedServiceId("ALL")}
              aria-pressed={selectedServiceId === "ALL"}
              className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedServiceId === "ALL"
                  ? "bg-studio-accent-dark text-white shadow-xs"
                  : "bg-studio-surface border border-studio-border text-studio-text hover:border-studio-primary"
              }`}
            >
              Tất cả chủ đề
            </button>
            {services.map((s) => {
              const active = selectedServiceId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedServiceId(s.id)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-studio-accent-dark text-white shadow-xs"
                      : "bg-studio-surface border border-studio-border text-studio-text hover:border-studio-primary"
                  }`}
                >
                  {stripChupPrefix(s.name)}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Nội dung Bộ sưu tập */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {loading ? (
          <div className="masonry-grid animate-pulse" aria-busy="true" aria-label="Đang tải thư viện concept">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className={`masonry-item rounded-2xl bg-studio-cream ${MASONRY_ASPECTS[i % MASONRY_ASPECTS.length]}`}
              />
            ))}
          </div>
        ) : filteredAlbums.length === 0 ? (
          <div className="bg-studio-surface rounded-3xl p-12 border border-studio-border text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center mx-auto">
              <Camera className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-sm text-studio-muted">Không tìm thấy khung hình nào khớp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedServiceId("ALL");
                setLocationFilter("ALL");
              }}
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Xem lại toàn bộ thư viện Concept
            </button>
          </div>
        ) : viewMode === "lookbook" ? (
          /* CHẾ ĐỘ 1: TƯỜNG ẢNH MASONRY LOOKBOOK (ẢNH LÀ NHÂN VẬT CHÍNH) */
          <div className="masonry-grid">
            {lookbookPhotos.map((photo, index) => {
              const aspectClass = MASONRY_ASPECTS[index % MASONRY_ASPECTS.length];
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxState({ items: lookbookPhotos, index })}
                  aria-label={`Xem toàn màn hình ảnh ${photo.conceptName} — ${stripChupPrefix(photo.serviceName)}`}
                  className="masonry-item group relative w-full rounded-2xl overflow-hidden bg-studio-cream-soft border border-studio-border block text-left cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
                >
                  <div className={`relative w-full ${aspectClass} overflow-hidden`}>
                    <img
                      src={photo.url}
                      alt={photo.conceptName}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700"
                      loading="lazy"
                    />
                    {/* Overlay tinh tế hiện rõ khi hover hoặc focus bàn phím */}
                    <div className="absolute inset-0 bg-gradient-to-t from-studio-text/85 via-studio-text/20 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300 flex flex-col justify-between p-4 sm:p-5">
                      <div className="flex items-center justify-end">
                        <span className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-md text-white flex items-center justify-center">
                          <Maximize2 className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </div>

                      <div className="text-white">
                        <span className="block text-[11px] uppercase tracking-[0.18em] text-studio-cream mb-0.5">
                          {stripChupPrefix(photo.serviceName)}
                        </span>
                        <p className="font-serif text-lg font-bold leading-snug">{photo.conceptName}</p>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* CHẾ ĐỘ 2: XEM THEO BỘ ẢNH (EDITORIAL ALBUM STORIES) */
          <div className="space-y-10">
            {filteredAlbums.map((album) => {
              const lead = album.photos[0];
              const subPhotos = album.photos.slice(1, 4);

              return (
                <article
                  key={album.id}
                  className="bg-studio-surface rounded-3xl overflow-hidden border border-studio-border p-5 sm:p-7 space-y-5 shadow-xs"
                >
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-studio-dark">
                          {stripChupPrefix(album.serviceName)}
                        </span>
                        <span className="text-studio-border" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-studio-dark">
                          {album.outdoor ? (
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Home className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{album.location}</span>
                        </span>
                        <span className="text-studio-border" aria-hidden="true">·</span>
                        <span className="text-xs text-studio-muted tabular-nums">
                          {album.photos.length} khung hình
                        </span>
                      </div>
                      <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
                        {album.name}
                      </h2>
                      <p className="text-sm text-studio-muted mt-1.5 max-w-2xl leading-relaxed">
                        {album.description}
                      </p>
                    </div>

                    {/* Bảng màu chủ đạo + nút xem bộ ảnh */}
                    <div className="flex flex-wrap items-center gap-3.5 shrink-0">
                      <div className="flex items-center -space-x-1.5" title="Bảng màu chủ đạo của bộ ảnh" aria-hidden="true">
                        {album.meta.palette.map((sw) => (
                          <span
                            key={sw.name}
                            className="w-6 h-6 rounded-full border-2 border-studio-surface shadow-xs"
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                      <span className="hidden sm:block w-px h-5 bg-studio-border" aria-hidden="true" />
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setLightboxState({ items: album.photos, index: 0 })}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Xem trọn bộ</span>
                        </button>
                        <Link
                          to={conceptUrl(album)}
                          className="inline-flex items-center justify-center gap-1 min-h-[44px] px-4 py-2 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white text-xs font-semibold transition-colors"
                        >
                          <span>Chi tiết</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Khung ghép Editorial: 1 ảnh chính + dải ảnh phụ cân đối chiều cao */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 md:h-[420px]">
                    {lead && (
                      <button
                        type="button"
                        onClick={() => setLightboxState({ items: album.photos, index: 0 })}
                        aria-label={`Xem ảnh chính của concept ${album.name}`}
                        className="md:col-span-6 relative aspect-[4/3] md:aspect-auto md:h-full rounded-2xl overflow-hidden bg-studio-cream-soft group cursor-zoom-in"
                      >
                        <img
                          src={lead.url}
                          alt={album.name}
                          className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                          loading="lazy"
                        />
                      </button>
                    )}

                    <div
                      className={`md:col-span-6 grid gap-3.5 md:h-full ${
                        subPhotos.length === 1
                          ? "grid-cols-1"
                          : subPhotos.length === 2
                          ? "grid-cols-2 md:grid-cols-1 md:grid-rows-2"
                          : "grid-cols-3 md:grid-cols-2 md:grid-rows-2"
                      }`}
                    >
                      {subPhotos.map((ph, idx) => (
                        <button
                          key={ph.id}
                          type="button"
                          onClick={() => setLightboxState({ items: album.photos, index: idx + 1 })}
                          aria-label={`Xem ảnh ${idx + 2} của concept ${album.name}`}
                          className={`relative rounded-2xl overflow-hidden bg-studio-cream-soft group cursor-zoom-in aspect-[4/3] md:aspect-auto md:h-full ${
                            idx === 0 && subPhotos.length === 3 ? "md:col-span-2" : ""
                          }`}
                        >
                          <img
                            src={ph.url}
                            alt={`${album.name} #${idx + 2}`}
                            className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.04] transition-transform duration-500"
                            loading="lazy"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Cẩm nang Khung giờ ánh sáng theo bối cảnh */}
      <section className="bg-studio-dark text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-primary-light mb-2">
                Bí Quyết Chọn Khung Giờ Đẹp
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
                Ánh Sáng Đẹp Nhất Cho Từng Concept
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-studio-cream/90 max-w-md">
              Chọn đúng khung giờ giúp ánh nắng và sắc da đạt độ tự nhiên cao nhất ngay từ lúc bấm máy.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {LIGHTING_GUIDES.map((guide) => (
              <div key={guide.slot} className="p-6 rounded-2xl bg-white/10 border border-white/15 space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream text-studio-dark text-xs font-bold tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{guide.slot}</span>
                </span>
                <h3 className="font-serif text-xl font-bold text-white">{guide.title}</h3>
                <p className="text-xs font-semibold text-studio-primary-light uppercase tracking-wider">
                  {guide.space}
                </p>
                <p className="text-sm text-studio-cream/90 leading-relaxed">{guide.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Gợi ý phối màu trang phục theo tông Concept */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-2">
              Gợi Ý Phối Đồ
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-studio-text">
              Bảng Màu Trang Phục Ăn Ảnh Theo Concept
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-studio-dark">
            <Palette className="w-4 h-4 text-studio-dark" aria-hidden="true" />
            <span>Hạn chế họa tiết chữ to để khung hình bền đẹp theo thời gian</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {OUTFIT_PALETTES.map((pal) => (
            <div key={pal.title} className="bg-studio-surface rounded-3xl p-6 border border-studio-border space-y-4">
              <div>
                <h3 className="font-serif text-xl font-bold text-studio-text">{pal.title}</h3>
                <p className="text-xs font-semibold text-studio-accent-dark mt-1">{pal.suitable}</p>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {pal.swatches.map((hex) => (
                  <div key={hex} className="space-y-1">
                    <div
                      className="h-10 rounded-xl border border-black/10"
                      style={{ backgroundColor: hex }}
                      aria-hidden="true"
                    />
                    <span className="block text-[11px] font-mono text-studio-muted text-center">{hex}</span>
                  </div>
                ))}
              </div>
              <p className="text-sm text-studio-muted leading-relaxed">{pal.tip}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Form đăng ký tư vấn Concept & Ý tưởng riêng */}
      <ConsultationSection
        services={services}
        sourcePage="Thư viện Concept"
        title="Muốn Nhân Viên Tư Vấn Concept & Trang Phục?"
        subtitle="Gửi yêu cầu để nhân viên tư vấn bối cảnh ánh sáng, phối màu trang phục hoặc thiết kế concept riêng theo cá tính của bạn."
      />

      {/* Dải kết trang tư vấn ý tưởng riêng */}
      <section className="bg-studio-cream border-t border-b border-studio-border py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-2">
              Tư Vấn Ý Tưởng Riêng
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
              Thích Một Concept Nào Trong Thư Viện?
            </h2>
            <p className="text-sm text-studio-muted mt-2 leading-relaxed">
              Bạn có thể chọn trực tiếp concept có sẵn hoặc ghi chú ý tưởng riêng khi đặt lịch để nhiếp ảnh gia chuẩn bị ánh sáng và bố cục theo đúng mong muốn.
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
            <Link
              to="/dich-vu"
              className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-full border border-studio-dark bg-studio-surface text-studio-dark hover:bg-studio-dark hover:text-white active:scale-[0.98] text-sm font-semibold whitespace-nowrap transition-all duration-200"
            >
              Xem bảng giá gói
            </Link>
            <Link
              to="/dat-lich"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-full bg-studio-accent-dark hover:bg-studio-accent active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shadow-xs transition-all duration-200"
            >
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Đặt lịch chụp ngay</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Full-screen Photo Lightbox lướt liên tiếp bằng phím mũi tên hoặc nút */}
      {lightboxState &&
        activePhoto &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-studio-text/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6"
            onClick={() => setLightboxState(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`Trình xem ảnh ${activePhoto.conceptName}`}
          >
            {/* Thanh trên: số thứ tự & nút đóng */}
            <div
              className="max-w-6xl w-full mx-auto flex items-center justify-between text-white/90"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 text-xs">
                <span className="px-3 py-1 rounded-full bg-white/10 font-mono tabular-nums">
                  {lightboxState.index + 1} / {lightboxState.items.length}
                </span>
                <span className="hidden sm:inline text-studio-cream/90">
                  {stripChupPrefix(activePhoto.serviceName)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxState(null)}
                className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Đóng trình xem ảnh"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Khu vực ảnh chính + điều hướng trái/phải */}
            <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
              {lightboxState.items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxState((prev) => ({
                        ...prev,
                        index: (prev.index - 1 + prev.items.length) % prev.items.length,
                      }));
                    }}
                    className="absolute left-1 sm:left-4 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Ảnh trước"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxState((prev) => ({
                        ...prev,
                        index: (prev.index + 1) % prev.items.length,
                      }));
                    }}
                    className="absolute right-1 sm:right-4 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Ảnh tiếp theo"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}

              <img
                src={activePhoto.url}
                alt={activePhoto.conceptName}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[70vh] max-w-full w-auto rounded-2xl object-contain shadow-2xl"
              />
            </div>

            {/* Thanh thông tin ảnh & hành động gọn gàng phía dưới */}
            <div
              className="max-w-5xl w-full mx-auto bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0 space-y-1">
                <h3 className="font-serif text-lg sm:text-xl font-bold leading-snug truncate">
                  {activePhoto.conceptName}
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-studio-cream/90">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-studio-primary-light" aria-hidden="true" />
                    <span>{activePhoto.location}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Sun className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    <span>{activePhoto.lighting}</span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <Link
                  to={conceptUrl({
                    id: activePhoto.conceptId,
                    slug: activePhoto.conceptSlug,
                    serviceId: activePhoto.serviceId,
                    serviceSlug: activePhoto.serviceSlug,
                  })}
                  onClick={() => setLightboxState(null)}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full border border-white/35 hover:bg-white hover:text-studio-text text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  Xem concept
                </Link>
                <Link
                  to={bookingUrl({
                    service: activePhoto.serviceSlug || activePhoto.serviceId,
                    concept: activePhoto.conceptSlug || activePhoto.conceptId,
                  })}
                  onClick={() => setLightboxState(null)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-studio-accent-dark hover:bg-studio-accent text-white text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Chụp phong cách này</span>
                </Link>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
