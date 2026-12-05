import { useEffect, useState } from "react";
import axiosClient from "../../api/axiosClient";
import HeroSection from "../../components/home/HeroSection";
import CommitmentBar from "../../components/home/CommitmentBar";
import ServicesSection from "../../components/home/ServicesSection";
import ConceptsSection from "../../components/home/ConceptsSection";
import StudioSpaceSection from "../../components/home/StudioSpaceSection";
import PhotographerSection from "../../components/home/PhotographerSection";
import VerifiedReviewsSection from "../../components/home/VerifiedReviewsSection";
import FaqSection from "../../components/home/FaqSection";
import ConsultationSection from "../../components/common/ConsultationSection";
import CtaBanner from "../../components/home/CtaBanner";

export default function HomePage() {
  const [services, setServices] = useState([]);
  const [concepts, setConcepts] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axiosClient.get("/api/services"),
      axiosClient.get("/api/concepts"),
      axiosClient.get("/api/photographers"),
      axiosClient.get("/api/reviews"),
    ])
      .then(([svcRes, conRes, phoRes, revRes]) => {
        setServices(svcRes.data?.data || []);
        setConcepts(conRes.data?.data || []);
        setPhotographers(phoRes.data?.data || []);
        setReviews(revRes.data?.data || []);
      })
      .catch((err) => console.error("Lỗi tải trang chủ:", err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-studio-bg text-studio-text">
      <HeroSection />
      <CommitmentBar />
      <ServicesSection services={services} loading={loading} />
      <ConceptsSection concepts={concepts} loading={loading} />
      <StudioSpaceSection />
      <PhotographerSection photographers={photographers} loading={loading} />
      <VerifiedReviewsSection reviews={reviews} loading={loading} />
      <FaqSection />
      <ConsultationSection services={services} sourcePage="Trang chủ" />
      <CtaBanner />
    </div>
  );
}
