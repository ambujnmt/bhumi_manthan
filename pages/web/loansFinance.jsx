import Header from "../../components/Home/Menu/Header";
import Footer from "../../components/Home/Menu/Footer";
import MetaTags from "../../components/Head/MetaTags";
import ComingSoon from "../../components/Innerpages/LoansFinance/ComingSoon";

// Footer "Loans & Finance" links (Home Loans, Gold Loans ...) open this page: Coming Soon for now
export default function LoansFinance() {
    return (
        <>
            <MetaTags
                title="Loans & Finance - Coming Soon | Bhumi Manthan"
                description="Home loans, gold loans, property valuation, legal verification and escrow services are coming soon on Bhumi Manthan."
                robots="noindex"
            />
            <Header />
            <ComingSoon />
            <Footer />
        </>
    );
}
