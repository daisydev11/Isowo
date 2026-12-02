import { ArrowRight, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/shared'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { HelpArea } from './helpContent'

export interface HelpTopicsProps {
  /** Areas with only the articles that match the search and the chosen area. */
  areas: HelpArea[]
  searching: boolean
  onClear: () => void
}

/** Questions grouped by area. Each answer opens in place, with steps and a link to the page it describes. */
export function HelpTopics({ areas, searching, onClear }: HelpTopicsProps) {
  if (areas.length === 0) {
    return (
      <Card>
        <EmptyState icon={SearchX} title="No answers match that search" description="Try a shorter word such as 'tax' or 'receipt', or send us your question with the form on this page." action={<Button variant="outline" onClick={onClear}>Clear search</Button>} />
      </Card>
    )
  }
  return (
    <div className="space-y-4">
      {areas.map((area) => (
        <Card key={area.id} className="px-5 pb-1 pt-5 sm:px-6">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary"><area.icon className="size-[18px]" /></span>
            {area.label}
          </h2>
          {/* While searching, every match is opened so the answer is visible without a click. */}
          <Accordion type="multiple" key={searching ? 'open' : 'closed'} defaultValue={searching ? area.articles.map((a) => a.id) : []} className="mt-2">
            {area.articles.map((article) => (
              <AccordionItem key={article.id} value={article.id} className="last:border-b-0">
                <AccordionTrigger className="py-4 text-[15px] font-semibold">{article.question}</AccordionTrigger>
                <AccordionContent className="pb-5">
                  <p className="max-w-2xl text-[15px] leading-6 text-muted-foreground">{article.answer}</p>
                  {article.steps && (
                    <ol className="mt-3 max-w-2xl list-decimal space-y-1.5 pl-5 text-[15px] leading-6 text-muted-foreground marker:font-semibold marker:text-foreground">
                      {article.steps.map((step) => <li key={step}>{step}</li>)}
                    </ol>
                  )}
                  {article.link && (
                    <Link to={article.link.to} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                      {article.link.label} <ArrowRight className="size-4" />
                    </Link>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Card>
      ))}
    </div>
  )
}
