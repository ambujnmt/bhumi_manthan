import Header from "../../components/Home/Menu/Header";
import Footer from "../../components/Home/Menu/Footer";
import About from "../../components/Innerpages/About/About";
import { getAbout } from "../../utils/fetchApi";

// Text + photos: Admin -> Site Settings -> About Us
// Meta tags: Admin -> SEO -> Page SEO (About Us)
export default function AboutPage({ about, images }) {
    return (
        <>
            <Header />
            <About initialAbout={about} initialImages={images} />
            <Footer />
        </>
    );
}

// Text comes with the HTML (static page), rebuilt at most every 60 sec.
export async function getStaticProps() {
    try {
        const res = await getAbout();
        // null = admin has not saved yet -> default text
        return { props: { about: res?.data?.about ?? null, images: res?.data?.images ?? null }, revalidate: 60 };
    } catch (error) {
        // API down -> About loads the text in browser
        console.error("About page fetch error:", error?.message);
        return { props: {}, revalidate: 60 };
    }
}
