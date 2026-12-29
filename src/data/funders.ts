// Every number, quote and contact detail on /grants that has to come from
// Stacey. A value in [square brackets] is a placeholder: the page highlights it
// until it is replaced with the real thing, without brackets.

export const facts = {
    // Soundry began in 2015 around local music festivals; the monthly
    // workshops began in 2018, and the workshop count is the total since then
    startYear: '2015',
    workshopsSince: '2018',
    years: '11+',
    workshops: '100+',
    participants: '[participants]',
    asOf: '[month and year these were counted]',
    legalStatus: '[nonprofit status and EIN]',
    funders: '[past funders and partners, with years]',
    goal: '[what Soundry is raising for, how much, and by when]',
    contactName: '[contact name]',
    contactEmail: '[contact e-mail]',
}

// What a gift of each size pays for, smallest first
export const costs = [
    { amount: '[$ per workshop]', covers: '[what one workshop costs to run]' },
    { amount: '[$ per guest]', covers: '[what one guest artist costs]' },
    {
        amount: '[$ per season]',
        covers: '[how many workshops a season has, and who they reach]',
    },
]

export const quotes = [
    { text: '[participant quote]', name: '[name, workshop attended]' },
    {
        text: '[quote from someone who went on to make their own work]',
        name: '[name, what they made or started]',
    },
]

export const isPlaceholder = (value: string) => value.startsWith('[')
