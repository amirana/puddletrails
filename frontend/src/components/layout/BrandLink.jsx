import { Link } from "react-router-dom";
import logo from "../../assets/logo.webp";

export default function BrandLink({ to = "/" }) {
    return (
        <Link to={to} className="w-[168px] shrink-0 overflow-hidden stacked:w-[clamp(108px,32vw,148px)]">
            <img className="-mt-[7%] -ml-[30%] w-[155%] max-w-none mix-blend-multiply" src={logo} width="2172" height="724" alt="PuddleTrails" />
        </Link>
    );
}
