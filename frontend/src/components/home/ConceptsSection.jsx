import { Link } from "react-router-dom";
import { conceptUrl } from "../../utils/routes";

export default function ConceptsSection({ concepts = [], loading = false }) {
  const featured = concepts.slice(0, 5);

  return (
    <section className="bg-[#F4F1EA] py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Thư Viện Concept
            </p>
            <h2
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Bối Cảnh &amp; Phong Cách Được Yêu Thích
            </h2>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center px-6 py-3 rounded-full border border-[#3E5C3B] text-[#3E5C3B] text-sm font-semibold hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] transition-all duration-200 self-start md:self-auto"
          >
            Khám phá toàn bộ thư viện Concept
          </Link>
        </div>

        {/* Bố cục Editorial bất đối xứng: 2 khung nổi bật (7/5) + 3 khung chuẩn phía dưới */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-pulse">
            <div className="md:col-span-7 aspect-[16/11] rounded-2xl bg-[#E5E0D5]" />
            <div className="md:col-span-5 aspect-[11/11] rounded-2xl bg-[#E5E0D5]" />
            <div className="md:col-span-4 aspect-[4/5] rounded-2xl bg-[#E5E0D5]" />
            <div className="md:col-span-4 aspect-[4/5] rounded-2xl bg-[#E5E0D5]" />
            <div className="md:col-span-4 aspect-[4/5] rounded-2xl bg-[#E5E0D5]" />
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
                className={`${colSpan} group relative rounded-2xl overflow-hidden border border-[#DDD8CC] bg-[#FAF9F5] hover:-translate-y-0.5 transition-all duration-200 block`}
              >
                <div className={`relative w-full ${aspectClass} overflow-hidden`}>
                  <img
                    src={concept.imageUrl}
                    alt={concept.name}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1E231D]/80 via-[#1E231D]/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                    <div className="min-w-0">
                      <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#FAF9F5]/85 mb-1.5">
                        {String(concept.serviceName || "").replace(/^chụp\s+/i, "")}
                      </span>
                      <h3
                        className={`${isLead ? "text-2xl sm:text-3xl" : "text-xl"} font-bold text-white leading-snug`}
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        {concept.name}
                      </h3>
                    </div>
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
