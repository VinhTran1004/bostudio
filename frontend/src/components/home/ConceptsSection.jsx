import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { conceptUrl } from "../../utils/routes";

export default function ConceptsSection({ concepts = [], loading = false }) {
  const featured = concepts.slice(0, 5);

  return (
    <section
      aria-labelledby="concepts-heading"
      className="bg-studio-bg py-20 lg:py-26"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-2.5">
              Thư Viện Concept
            </p>
            <h2
              id="concepts-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-studio-text leading-tight"
            >
              Bối Cảnh &amp; Phong Cách Được Yêu Thích
            </h2>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-full border border-studio-dark text-studio-dark text-sm font-semibold hover:bg-studio-dark hover:text-white active:scale-[0.98] transition-all duration-200 self-start md:self-auto cursor-pointer"
          >
            <span>Khám phá toàn bộ thư viện Concept</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {/* Bố cục Editorial bất đối xứng: 2 khung nổi bật (7/5) + 3 khung chuẩn phía dưới */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-pulse" aria-busy="true">
            <div className="md:col-span-7 aspect-[16/11] rounded-2xl bg-studio-cream" />
            <div className="md:col-span-5 aspect-[11/11] rounded-2xl bg-studio-cream" />
            <div className="md:col-span-4 aspect-[4/5] rounded-2xl bg-studio-cream" />
            <div className="md:col-span-4 aspect-[4/5] rounded-2xl bg-studio-cream" />
            <div className="md:col-span-4 aspect-[4/5] rounded-2xl bg-studio-cream" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {featured.map((concept, index) => {
              const isLead = index === 0;
              const isSecond = index === 1;
              const colSpan = isLead
                ? "md:col-span-7"
                : isSecond
                ? "md:col-span-5"
                : "md:col-span-4";
              const aspectClass = isLead
                ? "aspect-[4/3] md:aspect-[16/11]"
                : isSecond
                ? "aspect-[4/3] md:aspect-[11/11]"
                : "aspect-[4/5]";

              return (
                <Link
                  key={concept.id}
                  to={conceptUrl(concept)}
                  aria-label={`Khám phá concept ${concept.name}`}
                  className={`${colSpan} group relative rounded-2xl overflow-hidden border border-studio-border bg-studio-cream-soft hover:-translate-y-1 hover:shadow-md transition-all duration-200 block cursor-pointer`}
                >
                  <div className={`relative w-full ${aspectClass} overflow-hidden`}>
                    <img
                      src={concept.imageUrl}
                      alt={concept.name}
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-studio-text/85 via-studio-text/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-6 text-white flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <span className="inline-block text-xs font-semibold uppercase tracking-[0.14em] text-studio-cream mb-1.5">
                          {String(concept.serviceName || "").replace(/^chụp\s+/i, "")}
                        </span>
                        <h3
                          className={`font-serif ${
                            isLead ? "text-2xl sm:text-3xl" : "text-xl"
                          } font-bold text-white leading-snug`}
                        >
                          {concept.name}
                        </h3>
                      </div>
                      <span
                        className="w-10 h-10 rounded-full bg-studio-cream/95 text-studio-dark flex items-center justify-center shrink-0 group-hover:bg-studio-surface transition-colors duration-200"
                        aria-hidden="true"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
