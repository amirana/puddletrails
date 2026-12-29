import { useContext } from "react";
import { Link } from "react-router-dom";
import AuthContext from "../../context/AuthContext.jsx";
import logo from "../../assets/logo.webp";

const Footer = () => {
    const { user } = useContext(AuthContext);

    return (
        <footer className="border-t border-[#29201D]/10 py-4 sm:py-5">
            <div className="pt-wrap grid justify-items-center gap-3 text-center md:grid-cols-[1fr_auto_1fr] md:justify-items-stretch md:text-left">
                <div className="flex flex-col items-center gap-0.5 md:items-start">
                    <Link
                        to={user ? "/dashboard" : "/"}
                        aria-label="PuddleTrails home"
                        className="inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C94F46]"
                    >
                        <img
                            src={logo}
                            alt="PuddleTrails"
                            className="h-8 w-auto mix-blend-multiply"
                        />
                    </Link>
                    <span className="text-[11px] font-medium leading-4 text-[#786A62]">
                        Take the scenic route.
                    </span>
                </div>
                <nav
                    aria-label="Footer links"
                    className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-[#65554D] md:justify-start"
                >
                    <Link to="/privacy" className="inline-flex min-h-11 items-center hover:text-[#b73a2a] hover:underline">
                        Privacy Policy
                    </Link>
                    <Link to="/terms" className="inline-flex min-h-11 items-center hover:text-[#b73a2a] hover:underline">
                        Terms &amp; Conditions
                    </Link>
                    <a
                        href="https://www.instagram.com/puddletrailsapp/"
                        target="_blank"
                        rel="noreferrer"
                        className="transition-colors hover:text-[#C94F46] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C94F46]"
                    >
                        Instagram
                    </a>
                </nav>
                <p className="text-[11px] font-semibold text-[#786A62] md:justify-self-end md:self-center">
                    © {new Date().getFullYear()} PuddleTrails
                </p>
                <p className="text-center text-[10px] font-medium text-[#A49388] md:col-span-3">
                    Designed and developed by{" "}
                    <a
                        href="https://www.amirana.app/"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#786A62] underline-offset-4 transition-colors hover:text-[#C94F46] hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C94F46]"
                    >
                        Ami Rana
                    </a>
                </p>
            </div>
        </footer>
    );
};

export default Footer;
