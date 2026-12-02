import Header from "../../../components/Home/Menu/Header";
import Footer from "../../../components/Home/Menu/Footer";
import ProjectList from "../../../components/Innerpages/Projects/ProjectList";
import SideAds from "../../../components/Common/Ads/SideAds";

// New projects (header "New Projects" menu): ?launch_status= &builder= &city=
export default function Projects() {
  return (
    <>
      <Header />
      {/* Left / right ads beside the main section (Admin -> Ads) */}
      <SideAds sticky={false} railClass="lg:mt-10">
        <ProjectList />
      </SideAds>
      <Footer />
    </>
  );
}
