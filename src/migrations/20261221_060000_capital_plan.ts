import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'

const SLUG = 'capital-plan'

/** The board's working capital plan, from its document of October 2026. */
const PLAN = `## Introduction and background

This working plan seeks to identify capital needs for the historic Montague Common Hall, balancing accessibility, building preservation, sustainability, and the needs of community users. It is intended to support board discussion and grant planning, not to imply that proposed projects have been approved or funded.

Originally built in 1835 as a Unitarian church, the building was purchased by the Montague Grange #141 in 1936. During its conversion to a Grange hall, the structure was raised approximately four to five feet and a basement was excavated. The new lower level included a brick-and-rubble foundation, concrete floors and stairs, a kitchen, dining room, and rear & side entrances. A second floor was installed in the front of the building, and the steeple was removed. On the main floor, a cloakroom and large closet were put in under the new second floor. In the main room, a stage and maple dance floor were added.

These historic alterations helped establish the building’s present form and continue to shape its usage, preservation, accessibility, and moisture-management needs. In 2013 the local Grange dissolved after many years of declining membership and the Hall passed to a volunteer nonprofit organization and was renamed the Montague Common Hall.

Historically, major capital work has depended on targeted fundraising and grants rather than a fixed annual capital allocation. Project timing will depend on prioritization, funding, design, permitting, contractor availability, and volunteer capacity.

## Current capital projects

### Accessible front entrance and site improvements

Scope includes a landscaped entrance ramp and walkways, accessible parking and driveway improvements, grading and drainage work, and replacement front entrance doors with suitable accessible clear opening, egress capacity, historically compatible appearance, threshold, and hardware. We have contracted with Integrity Building and Development and are in the final stages of design, with construction estimates expected soon. We anticipate breaking ground in spring 2027.

### Rooftop solar photovoltaic system

A rooftop solar array is planned to offset the Hall’s increased electricity consumption following the installation of mini-split heat pumps. A proposal, including pricing, has been received from PV Squared, who are prepared to proceed once the project is authorized. The system would need to be installed and operational by the end of 2027 to qualify for a 30% federal incentive. The remaining decisions concern funding, timing, and final approval.

### First-floor accessible bathroom and storage

The Hall is beginning to plan for a fully accessible, gender-neutral bathroom on the main floor, potentially by converting the existing storage closet. This would represent the next major step toward accessibility following the entrance and site improvements. Early planning must address layout, plumbing, cost, and replacement storage for materials currently housed in the closet, particularly the antique card tables.

## Potential improvements

The following projects represent identified needs and potential improvements to the Montague Common Hall. The purpose of this inventory is to provide a starting point for board discussion about which projects should be included in the Hall’s five-year capital improvement plan, their relative importance, and the resources required to undertake them.

### Rear exit steps

Steps continue pulling away from building. Usable at present, but could become a safety issue; evaluate condition and repair or replace before deterioration worsens.

### Maple dance floor refinishing

Previously refinished in 2018; needs refinishing again. Select a finish appropriate for dancing.

### Basement moisture remediation

Persistent groundwater pressure affects floor and lower walls with occasional heavy-rain infiltration. Existing dehumidifier, mini-split, and periodic mold-resistant painting manage symptoms. Assess impact of planned exterior drainage improvements before developing further waterproofing strategy.

### Historic tin ceiling restoration

Original tin ceiling remains concealed by suspended ceiling. Explore restoration feasibility, lead-paint considerations, lighting, air circulation, cost, and disruption.

### Building structural assessment

Consider a professional assessment of the building’s foundation and structural framing to identify any developing problems and inform long-term preservation planning.

### Electrical system assessment and upgrades

Review the capacity and condition of the Hall’s electrical service and distribution system in relation to existing equipment and potential future improvements.

### Furnace replacement planning

1970s oil furnace remains reliable and provides rapid event heat supplementing the mini-splits. Obtain condition assessment and compare replacement options.

### Internet access and Wi-Fi

Consider installing permanent internet service and Wi-Fi to support building systems as well as renters, performers, and other Hall users. Although installation costs would likely be modest, ongoing service fees will have to be considered. Evaluate available service options, potential benefits, and long-term operating costs.

### Stage lighting

Consider modest controllable LED stage lighting suited to performances and events. Need to define scope with users.

### Video projector

Provide projector for existing retractable proscenium screen, compare portable and installed solutions, explore options for finding donated equipment.

### Basement renovation and accessibility

Defer lift or elevator until basement moisture is controlled and a comprehensive renovation is justified, accessibility to main-floor activities takes precedence.

### Kitchen refresh

Modest upgrades to equipment, storage, and work surfaces would improve the kitchen’s usefulness for existing events. Conversion to a licensed commercial kitchen would require substantial investment and should only be considered if sufficient demand and financial justification emerge.

### Window efficiency upgrades

Rehabilitated windows remain a source of significant heat loss but are in reasonable condition. Not an immediate replacement priority, but we should research removable insulating inserts.

### Interior painting and upkeep

Continue targeted painting and finishes maintenance. While not technically a capital project, this work needs to be considered and scheduled alongside any larger capital-scale interior projects.

## Next steps

Board members are invited to review this inventory, identify any errors or omissions, and suggest additional projects. We will then evaluate each project based on its purpose and community benefit, current condition, dependencies, estimated cost, ongoing maintenance requirements, preferred completion date, and potential funding sources. This process will help us establish priorities and develop a realistic five-year capital improvement schedule.

## Building history and completed capital improvements

- **1835**: Building constructed as a Unitarian church
- **1936**: Montague Grange takes over the building and converts it into its current form
- **2008**: Second floor Montague Historical Society space rehabilitated
- **2014**: Cloakroom walls & ceiling renovated
- **2014**: New foyer and cloakroom flooring installed
- **2015**: Cupola repaired and restored
- **2016**: Overhead fluorescent lighting replaced with LEDs
- **2016**: Main hall walls renovated
- **2017**: Eight large main hall windows rehabilitated
- **2017**: Basement side entrance renovated
- **2018**: Maple dance floor refinished
- **2018**: Additional stage lighting and electrical outlets installed
- **2019**: Entire roof reshingled, including cupola and stage
- **2020**: Cellulose insulation blown into exterior walls and attic
- **2020**: All basement windows and frames replaced
- **2020**: Hot water heater replaced
- **2021**: Entire exterior repainted
- **2022**: Front Gothic windows repaired and reglazed
- **2022**: Sewer line replaced from building to street
- **2022**: Basement toilets replaced
- **2023**: Exterior doors other than main front doors replaced
- **2024**: Mini-split heat pumps and basement dehumidifier installed
- **Various**: Substantial interior painting & minor repairs`

/** What the About page's section says after its first sentence. */
const LINK = `Read about the work done so far, and what we plan next, in our [capital improvement plan](/${SLUG}).`

const OLD_FIRST =
  'Thanks to generous individual donors, major grants, and countless volunteer hours, we’ve accomplished an extensive range of building improvements, including:'

type Node = { type?: string; tag?: string; text?: string; children?: Node[] }
const text = (n: Node): string => (n.text ?? '') + (n.children ?? []).map(text).join('')
const squash = (s: string) => s.replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()

/**
 * Content only: adds the capital improvement plan as a page, and shortens the About page's
 * "Preserving and Improving the Hall" to its first sentence and a link to it. The About page is
 * changed only if that section is still as it was.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const lexical = (markdown: string) => convertMarkdownToLexical({ editorConfig, markdown })

  const { totalDocs } = await payload.count({
    collection: 'pages',
    where: { slug: { equals: SLUG } },
    req,
  })
  if (!totalDocs) {
    await payload.create({
      collection: 'pages',
      data: {
        title: 'Working Toward a Five-Year Capital Improvement Plan, 2027–2031',
        slug: SLUG,
        summary: 'Working draft, October 2026.',
        content: lexical(PLAN) as never,
        _status: 'published',
      },
      req,
    })
  }

  const about = (
    await payload.find({
      collection: 'pages',
      where: { slug: { equals: 'about' } },
      limit: 1,
      depth: 0,
      req,
    })
  ).docs[0]
  const nodes = ((about?.content as { root?: Node } | null)?.root?.children ?? []) as Node[]
  const at = nodes.findIndex(
    (n) => n.type === 'heading' && squash(text(n)) === 'Preserving and Improving the Hall',
  )
  const end = nodes.findIndex((n, i) => i > at && n.type === 'heading')
  const first = nodes[at + 1]
  const changed = Boolean(
    about && at >= 0 && end > at + 1 && first && squash(text(first)) === squash(OLD_FIRST),
  )
  if (changed) {
    const replacement = lexical(`${OLD_FIRST.replace(/, including:$/, '.')}\n\n${LINK}`).root
      .children as Node[]
    const content = about.content as unknown as { root: { children: Node[] } }
    await payload.update({
      collection: 'pages',
      id: about.id,
      data: {
        content: {
          ...content,
          root: {
            ...content.root,
            children: [...nodes.slice(0, at + 1), ...replacement, ...nodes.slice(end)],
          },
        } as never,
        _status: 'published',
      },
      req,
    })
  }
  payload.logger.info(
    `Capital plan page ${totalDocs ? 'already there' : 'added'}; About page ${changed ? '' : 'not '}changed`,
  )
}

export async function down(): Promise<void> {}
