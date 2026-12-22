import coast from "../../assets/illustration1.webp";

export function PaperPlane({ className }) {
    return (
        <svg className={className} viewBox="0 0 220 102" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path strokeDasharray="7 8" d="M3 97C44 90 93 34 66 31S47 96 151 38" />
            <path fill="#ffcf48" d="M148 22L213 4L176 62L173 39Z" />
            <path d="M176 62L185 43L211 6L173 39L159 72L198 58L185 43M159 72L163 45L173 39" fill="#fff7e2" />
        </svg>
    );
}

export default function Postcard({ compactFlight = false, image = coast, alt = "The PuddleTrails friends studying a map above a sunny coastal village" }) {
    return (
        <figure className="pt-photo relative mx-auto w-[92%] bg-white px-[2.8%] pt-[2.8%]
            shadow-[0_12px_25px_#5030161c,0_2px_5px_#5030161f] [transform:rotate(5deg)] stacked:w-[min(90%,490px)]
            stacked:[transform:rotate(4deg)] motion-safe:hover:[transform:rotate(2deg)_translateY(-4px)]">
            <PaperPlane className={compactFlight
                ? "absolute -top-[13%] -left-[10%] w-[32%] [transform:rotate(-10deg)]"
                : "absolute -top-[15%] -left-[30%] w-[40%] [transform:rotate(-10deg)] nav-compact:-top-[25%] nav-compact:-left-[24%] stacked:-top-[11%] stacked:-left-[9%] stacked:w-[30%]"} />
            <img className="aspect-[1.5] w-full object-cover" src={image} alt={alt} fetchPriority="high" />
            <figcaption className="text-center font-handwriting text-[clamp(21px,2.4vw,34px)] leading-[2] font-semibold">Amalfi Coast, Italy <span className="text-trail-coral">♡</span></figcaption>
            <svg className="absolute -right-[5%] -bottom-[6%] w-[24%] text-[#287560] [transform:rotate(12deg)] stacked:-right-[6%]" viewBox="0 0 130 130" aria-hidden="true">
                <defs><path id="stamp-ring" d="M65 65m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0" /></defs>
                <g fill="none" stroke="currentColor" strokeWidth="3">
                    <circle cx="65" cy="65" r="61" fill="#f9f5d9" />
                    <circle cx="65" cy="65" r="40" strokeWidth="1.5" />
                    <path d="M36 70H94M48 70a17 17 0 0 1 34 0M65 47V35M48 53L41 44M82 53L89 44M44 60L34 57M86 60L96 57M40 78q6 5 12 0t12 0t12 0t12 0M48 87q5 4 10 0t10 0t10 0" />
                </g>
                <text fill="currentColor" fontSize="14" letterSpacing="2.3" fontWeight="800">
                    <textPath href="#stamp-ring" startOffset="25%" textAnchor="middle">PUDDLETRAILS</textPath>
                    <textPath href="#stamp-ring" startOffset="75%" textAnchor="middle">✦ ITALIA ✦</textPath>
                </text>
            </svg>
        </figure>
    );
}
