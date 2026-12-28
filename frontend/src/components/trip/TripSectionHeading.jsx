const TripSectionHeading = ({ label, title, dialogTitleId, description, children }) => (
    <header className={`flex justify-between gap-3 ${dialogTitleId ? "items-start" : "flex-wrap items-center"}`}>
        <div className="min-w-0">
            {label && <p className="pt-label">{label}</p>}
            <h2 id={dialogTitleId} className="m-0 font-scoutie text-[clamp(25px,2.4vw,34px)] leading-[1.15] font-extrabold tracking-[-.006em] text-[#342019] wrap-anywhere">{title}</h2>
            {description && <p className="mt-[6px] text-[15px] text-[#65554d] phone:text-[14px]">{description}</p>}
        </div>
        {children}
    </header>
);

export default TripSectionHeading;
