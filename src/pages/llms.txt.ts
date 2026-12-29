export async function GET() {
    const body = `# Soundry

> Omaha's experimental music education and DIY instrument creation workshops - emphasizing playing, listening, creating, and collaborative work.

## Pages

- [Soundry](https://soundryomaha.org/): Events calendar, email signup, donation, and booking information for Soundry's experimental music workshops in Omaha.
- [For Funders](https://soundryomaha.org/grants/): What Soundry does, who it reaches, who runs it, and what funding pays for.

This file is advertised via an HTTP \`Link: </llms.txt>; rel="service-doc"\` response header.
`
    return new Response(body, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
}
