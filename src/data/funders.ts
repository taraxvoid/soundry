// Every number, quote and contact detail on /grants that has to come from
// Stacey. A value in [square brackets] is a placeholder: the page highlights it
// until it is replaced with the real thing, without brackets.

export const facts = {
    startYear: '[start year]',
    years: '[years]',
    workshops: '[workshops]',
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
