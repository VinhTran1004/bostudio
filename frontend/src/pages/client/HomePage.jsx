import { useEffect, useState } from "react";
import axiosClient from "../../api/axiosClient";
import HeroSection from "../../components/home/HeroSection";
import CommitmentBar from "../../components/home/CommitmentBar";
import ServicesSection from "../../components/home/ServicesSection";
import ConceptsSection from "../../components/home/ConceptsSection";
import PhotographerSection from "../../components/home/PhotographerSection";
import CtaBanner from "../../components/home/CtaBanner";

export default function HomePage() {
  const [services, setServices] = useState([]);
  const [concepts, setConcepts] = useState([]);
  const [photographers, setPhotographers] = useState([]);

  useEffect(() => {
    Promise.all([
      axiosClient.get("/api/services"),
      axiosClient.get("/api/concepts"),
      axiosClient.get("/api/photographers"),
    ])
      .then(([svcRes, conRes, phoRes]) => {
        setServices(svcRes.data?.data || []);
        setConcepts(conRes.data?.data || []);
        setPhotographers(phoRes.data?.data || []);
      })
      .catch((err) => console.error("Lỗi tải trang chủ:", err));
  }, []);

  return (
    <div>
      <HeroSection />
      <CommitmentBar />
      <ServicesSection services={services} />
      <ConceptsSection concepts={concepts} />
      <PhotographerSection photographers={photographers} />
      <CtaBanner />
    </div>
  );
}
