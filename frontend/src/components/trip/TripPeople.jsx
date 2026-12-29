import { useEffect, useState } from "react";
import { Crown, Mail, Plus, UserRound } from "lucide-react";
import { buttonStyles } from "../ui/buttonStyles.js";
import { peopleGroups, travelerName } from "../../services/tripPeople.js";
import TripSectionHeading from "./TripSectionHeading.jsx";

const action = "min-h-11 rounded-xl px-3 tiny:px-2 text-sm font-bold text-[#943528] hover:bg-[#fff0df] focus-visible:outline-2 focus-visible:outline-offset-2";
const row = "flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4";
const controls = "flex flex-wrap items-center gap-1 max-sm:-ml-3 tiny:-ml-2";
const badge = "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-bold capitalize";

export function TravelerAvatar({ member }) {
    const name = travelerName(member);
    const style = "grid size-[36px] shrink-0 place-items-center rounded-full border-2 border-white bg-[#ffe1d6] object-cover text-[12px] font-bold text-[#943528]";
    if (member.user?.avatar) return <img className={style} src={member.user.avatar} alt="" title={name} />;
    const initials = name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join("");
    return <span className={style} title={name} aria-hidden="true">{initials}</span>;
}

function Group({ title, count, description, children }) {
    if (!count) return null;
    return (
        <section className="rounded-[22px] border border-[#eadfd4] bg-white px-5 pt-5 phone:px-4">
            <h3 className="flex items-center gap-2 text-[18px] font-bold">{title}
                <span className="rounded-full bg-[#f7f0e8] px-2.5 py-0.5 text-sm text-[#65554d]">{count}</span>
            </h3>
            <p className="mb-3 mt-1 text-sm text-[#65554d]">{description}</p>
            <ul className="divide-y divide-[#eee7df] border-t border-[#eee7df]">{children}</ul>
        </section>
    );
}

function Identity({ icon, name, children }) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            {icon}
            <div className="min-w-0 wrap-anywhere">
                <p className="font-bold">{name}</p>
                {children && <p className="mt-0.5 text-sm text-[#65554d]">{children}</p>}
            </div>
        </div>
    );
}

export default function TripPeople({ trip, userId, guest, onAction, notice }) {
    const owner = trip.role === "owner";
    const members = trip.members ?? [];
    const [now, setNow] = useState(Date.now);
    const { pending, named } = peopleGroups(trip, now);
    const expiry = Math.min(...pending.map(({ invitation }) => Date.parse(invitation.expiresAt)));
    useEffect(() => {
        if (!Number.isFinite(expiry)) return;
        const timer = setTimeout(() => setNow(Date.now()), Math.max(0, expiry - Date.now()));
        return () => clearTimeout(timer);
    }, [expiry]);

    return (
        <section className="space-y-5">
            <TripSectionHeading title="People" description={guest
                ? "Add names here. Sign up and save your trip to invite people by email."
                : owner ? "Invite someone to plan with you, or add their name without sharing the trip."
                : "Only the trip owner can invite people or change access."}>
                {owner && <div className="flex flex-wrap items-center gap-3 max-[360px]:w-full max-[360px]:flex-col max-[360px]:items-stretch">
                    <button className={buttonStyles({ size: "inline" })} onClick={() => onAction(guest ? "signup" : "invite")}>
                        <Mail size={16} aria-hidden="true" /> Invite by email
                    </button>
                    <button className={action + " inline-flex items-center justify-center gap-1.5 border border-[#dfd1c2] bg-white"} onClick={() => onAction("name")}>
                        <Plus size={16} aria-hidden="true" /> Add traveler
                    </button>
                </div>}
            </TripSectionHeading>

            {notice && <p role="status" className="sticky top-2 z-10 rounded-xl bg-[#e4f4ec] px-4 py-3 text-sm text-[#226653] shadow-sm wrap-anywhere">{notice}</p>}
            <Group title={guest ? "On this device" : "Trip members"} count={members.length}
                description={guest ? "Only you can see this draft in this browser." : "Viewers can read plans, comment and check off items. Editors can also change plans. Only the owner sees member emails."}>
                {members.map(member => {
                    const name = travelerName(member);
                    const me = member.user?._id === userId;
                    const isOwner = member.role === "owner";
                    return (
                        <li className={row} key={member._id}>
                            <Identity icon={<TravelerAvatar member={member} />} name={me ? name + " (you)" : name}>
                                {owner && member.user?.email}
                            </Identity>
                            <div className="flex shrink-0 flex-wrap items-center gap-1 max-[360px]:gap-0">
                                <span className={badge + (isOwner ? " bg-[#fff0cf] text-[#764416]" : " bg-[#e4f4ec] text-[#226653] tiny:px-2")}>
                                    {isOwner && <Crown size={15} aria-hidden="true" />}{member.role}
                                </span>
                                {owner && !isOwner && !me && <>
                                    <button className={action} aria-label={`Change role for ${name}`} onClick={() => onAction("role", member)}>Change role</button>
                                    <button className={action} aria-label={`Remove ${name}`} onClick={() => onAction("remove", member)}>Remove</button>
                                </>}
                                {!owner && me && <button className={action} onClick={() => onAction("leave")}>Leave trip</button>}
                            </div>
                        </li>
                    );
                })}
            </Group>

            <Group title="Pending invitations" count={pending.length} description="Access starts when they accept. Only named travelers count toward the trip total before then.">
                {pending.map(({ invitation, person }) => (
                    <li className={row} key={invitation._id}>
                        <Identity icon={<Mail size={21} className="mx-2 shrink-0 text-[#a65725]" aria-hidden="true" />}
                            name={person?.name || invitation.email}>
                            {person && <>{invitation.email}<br /></>}
                            <span className="capitalize">{invitation.role}</span> · Expires{" "}
                            <time dateTime={invitation.expiresAt}>{new Date(invitation.expiresAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>
                        </Identity>
                        <div className={controls + " shrink-0 max-lg:flex-col max-lg:items-start"}>
                            <div className="flex gap-1">
                                <button className={action} aria-label={`Resend invitation to ${invitation.email}`} onClick={() => onAction("resend", person, invitation)}>Resend</button>
                                <button className={action} aria-label={`Revoke invitation to ${invitation.email}`} onClick={() => onAction("revoke", person, invitation)}>Revoke</button>
                            </div>
                            {person && <div className="flex gap-1 lg:border-l lg:border-[#eadfd4] lg:pl-1">
                                <button className={action} aria-label={`Rename ${person.name}`} onClick={() => onAction("name", person)}>Rename</button>
                                <button className={action} aria-label={`Remove ${person.name}`} onClick={() => onAction("removeName", person, invitation)}>Remove</button>
                            </div>}
                        </div>
                    </li>
                ))}
            </Group>

            <Group title="Name only" count={named.length} description="These travelers count toward the trip total. They can’t see the plans.">
                {named.map(person => (
                    <li className={row} key={person._id}>
                        <Identity icon={<UserRound size={21} className="mx-2 shrink-0 text-[#786a62]" aria-hidden="true" />} name={person.name} />
                        {owner && <div className={controls + " sm:shrink-0"}>
                            {!guest && <button className={action} aria-label={`Invite ${person.name} by email`} onClick={() => onAction("invite", person)}>Invite</button>}
                            <button className={action} aria-label={`Rename ${person.name}`} onClick={() => onAction("name", person)}>Rename</button>
                            <button className={action} aria-label={`Remove ${person.name}`} onClick={() => onAction("removeName", person)}>Remove</button>
                        </div>}
                    </li>
                ))}
            </Group>
        </section>
    );
}
