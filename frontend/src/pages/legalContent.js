// Complete these details before publication. Both pages use the same contact.
export const operator = {
    name: "",
    location: "",
    email: "",
};

export const privacy = {
    path: "/privacy",
    title: "Privacy Policy",
    updated: "2026-12-29",
    intro: "Here’s what we collect when you plan a trip, what your group can see and how to manage your information.",
    sections: [
        {
            id: "information",
            title: "What we collect",
            paragraphs: [
                "When you create an account, we collect your name and email address. We store a hash of your password. You can also add a profile photo, city and country.",
                "Your trip may include destinations, dates, activities, comments, checklists, budgets, expenses, reservations and uploaded files. Other travelers can add information about you, such as your name on a guest list or your email address for an invitation, even if you don’t have an account.",
                "We use this information to run your account, save plans, share changes with your group, deliver requested emails and prevent misuse.",
            ],
        },
        {
            id: "guest-trips",
            title: "Planning as a guest",
            paragraphs: [
                "We save your guest trip in this browser on this device. Anyone using the same browser profile may be able to open it. Deleting the draft or clearing site data removes the local copy.",
                "If you choose to save the trip at signup, we also keep a temporary copy on our servers for up to seven days. Verify your email during that time, even on another device, to move the trip into your account. Opening your dashboard in the original browser lets us clear the transferred draft.",
            ],
        },
        {
            id: "sharing",
            title: "What your group can see",
            paragraphs: [
                "Trip members can see each other’s names and profile photos. Only the trip owner sees member email addresses in the People tab and the list of pending invitations.",
                "Everyone on the trip, including viewers, can see shared plans, comments, expenses, booking references and attachments. Remove details your group doesn’t need before uploading a file. People who have a direct file link may be able to open it outside PuddleTrails.",
                "Leaving a trip or losing access stops you from opening it through your account. Your contributions may remain in the shared plan, and other people may keep copies they already downloaded.",
            ],
        },
        {
            id: "invitations",
            title: "Invitations and email",
            paragraphs: [
                "If someone invites you, we use your email address to send the trip title, proposed role and a link that expires after seven days. You choose whether to join. The owner can resend or revoke the invitation.",
                "We may include an invitation reference in verification and password reset links so you can continue on another device. We check that your verified account matches the invitation before showing you the plan or letting you join.",
                "To limit unwanted invitations, we keep recent delivery attempts using the sender’s account ID and a hash of the recipient address. These limits use a rolling hour. The temporary records are scheduled for deletion after an hour of inactivity.",
            ],
        },
        {
            id: "cookies",
            title: "Cookies and analytics",
            paragraphs: [
                "A sign-in cookie lets us renew your session. We also use browser storage for guest drafts. Blocking cookies or clearing site data can sign you out or remove unsaved plans.",
                "When analytics is enabled, we use PostHog to understand which features people use and diagnose errors. This can include account and device identifiers, pages visited, actions such as creating a trip, and technical details about your browser and connection. PostHog may use cookies or local storage to recognize a browser.",
                "We exclude the dashboard, profile and trip details screens from automatic interaction capture. We still record selected events, such as sending an invitation and the role offered. We do not sell personal information.",
            ],
        },
        {
            id: "providers",
            title: "Services we use",
            paragraphs: [
                "Vercel and Render host the app and API. MongoDB Atlas stores account and trip records. Resend delivers email. Cloudinary stores profile photos and booking attachments. These providers may process data in countries other than the one where you live.",
                "When a map loads, Google Maps receives the destination or search query. We also use Google Fonts. Loading these services sends technical information such as your IP address and browser details to Google.",
                "We may also share information when required by law or when necessary to investigate misuse and protect people using the service.",
            ],
        },
        {
            id: "retention",
            title: "Keeping and removing data",
            paragraphs: [
                "We keep account and trip data while needed to provide the service. Owners can delete trips. An invitation link expiring does not automatically erase the invitation record. We may retain limited records for security, legal obligations or dispute resolution.",
                "Keep your password and email links private. If you think someone has accessed your account, reset your password and contact us.",
            ],
        },
        {
            id: "choices",
            title: "Your choices and rights",
            paragraphs: [
                "You can edit profile details, leave a shared trip or delete a trip you own. To request a copy of your information, a correction, account deletion or help with an unwanted invitation, use the contact option below. We may need to verify your identity first.",
                "Depending on where you live, you may also be able to restrict or object to certain uses of your data, withdraw consent where we rely on it, or complain to your local data protection authority.",
                "PuddleTrails is intended for adults planning trips and is not designed for children under 13. Please contact us if you believe a child has shared personal information with us.",
            ],
        },
    ],
};

export const terms = {
    path: "/terms",
    title: "Terms & Conditions",
    updated: "2026-12-29",
    intro: "These terms cover planning a trip with PuddleTrails, inviting others and sharing information with your group.",
    sections: [
        {
            id: "using-puddletrails",
            title: "Using PuddleTrails",
            paragraphs: [
                "By creating an account or using PuddleTrails as a guest, you agree to these terms. If you don’t agree, please don’t use the service. You must be able to enter into an agreement under the laws that apply to you.",
                "PuddleTrails helps you organize travel plans. Adding a flight, hotel or expense records information for your group. It doesn’t make a reservation, confirm payment, transfer money or change an existing booking.",
            ],
        },
        {
            id: "accounts",
            title: "Accounts and guest trips",
            paragraphs: [
                "Use an email address you control and keep your account details accurate. Keep passwords, verification links and reset links private. Tell us if you suspect unauthorized use.",
                "Guest trips are saved in the current browser. They can be lost if you clear site data or lose the device. If you choose to save your guest trip at signup, verify your email within seven days to transfer the temporary copy to your account.",
            ],
        },
        {
            id: "collaboration",
            title: "Invitations and access",
            paragraphs: [
                "Only invite people who reasonably expect to hear from you. Check the address and role before sending. Adding a name to the traveler list does not grant access. An invited person joins only after accepting with the matching verified account.",
                "The owner manages invitations, changes roles, removes members and can delete the trip for everyone. Editors can change shared plans, bookings and budgets. Viewers can read plans, comment and check off items. Members can leave a trip they don’t own.",
                "People you invite can see shared files and booking details once they join. Changes by one person can affect the whole group. Keep your own copies of important travel documents.",
            ],
        },
        {
            id: "content",
            title: "Your content",
            paragraphs: [
                "You keep your rights to the content you add. You give us permission to store, copy, display and share that content as needed to run PuddleTrails for you and the members of your trip.",
                "Only share material you have permission to use. Get permission before adding another person’s personal information. Remove unnecessary identity, payment and medical details from documents before you share them.",
                "Leaving a trip does not automatically remove your contributions from the group’s plan. Contact us if you need help with information shared about you.",
            ],
        },
        {
            id: "acceptable-use",
            title: "Respecting other travelers",
            paragraphs: [
                "Don’t send spam, harass people, impersonate others or keep inviting someone who has asked you to stop. Don’t upload harmful or unlawful content, misuse other people’s data, bypass access or sending limits, or interfere with the service.",
                "We may limit invitations, remove harmful content or restrict access when necessary to address abuse, protect travelers or comply with the law. Contact us if you believe we’ve made a mistake.",
            ],
        },
        {
            id: "travel",
            title: "Bookings and outside services",
            paragraphs: [
                "Check times, prices, entry requirements and reservation details with the relevant provider or authority before traveling. Maps, search results and plans entered by other travelers may be incomplete or out of date.",
                "When you follow an external link or book with another provider, that provider’s terms and privacy practices apply. Contact the provider directly about changes, refunds or cancellations.",
            ],
        },
        {
            id: "availability",
            title: "Availability and responsibility",
            paragraphs: [
                "Updates, maintenance and outages may interrupt access. Keep essential details somewhere you can reach offline, especially confirmation numbers and tickets.",
                "We’re responsible for the service we provide under applicable law. Nothing in these terms excludes liability that cannot legally be excluded or takes away mandatory consumer rights.",
            ],
        },
        {
            id: "ending-use",
            title: "If you stop using the service",
            paragraphs: [
                "You can stop using PuddleTrails at any time. You can delete your guest draft, leave trips or delete trips you own. Before deleting a shared trip, give your group a chance to save anything they need.",
                "For account deletion or help resolving a problem, contact us below. Our Privacy Policy explains how we handle information that remains in shared plans.",
            ],
        },
    ],
};
