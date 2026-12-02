// "New investigation" as a chat: the student describes a bug in their own words (an error or code
// is optional), the AI asks at most a couple of short questions, then proposes a case card the
// student confirms. Shared by the API (limits, validation) and the app (limits).

// turns: messages a student sends per investigation; the last one always gets a card.
// followUps: questions the AI may ask before it has to propose one.
// message: characters per message. error and code: characters of a pasted error or code.
export const INVESTIGATE_LIMITS = { turns: 3, followUps: 2, message: 2000, error: 2000, code: 6000 }

// The proposal a student confirms is signed by the server and only good for this long.
export const PROPOSAL_HOURS = 24
