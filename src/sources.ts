// Исследования и методики, на которых основаны расчёты. Показываются в Инструменты → Источники и в «О приложении».
// topic — индекс в t.sourceTopics; title: строка или ключ словаря
export const SOURCES: { topic: number; title: string; key?: 'sourceCdc' | 'sourceWho'; url: string }[] = [
  { topic: 0, title: '', key: 'sourceCdc', url: 'https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html' },
  { topic: 1, title: 'NHLBI — Aim for a Healthy Weight', url: 'https://www.nhlbi.nih.gov/health/educational/lose_wt/index.htm' },
  { topic: 2, title: 'Helms, Aragon, Fitschen. J Int Soc Sports Nutr, 2014', url: 'https://pubmed.ncbi.nlm.nih.gov/24864135/' },
  { topic: 3, title: '', key: 'sourceWho', url: 'https://www.who.int/data/gho/data/themes/topics/topic-details/GHO/body-mass-index' },
  { topic: 4, title: 'Mifflin, St Jeor et al. Am J Clin Nutr, 1990', url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/' },
  { topic: 5, title: 'John Walker — The Hacker’s Diet', url: 'https://www.fourmilab.ch/hackdiet/' },
  { topic: 6, title: 'White, Hitchcock, Vigna, Prior. Obstet Gynecol Int, 2011', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3154522/' },
  { topic: 7, title: 'Am J Hum Biol, 2023 (PMID 37395124)', url: 'https://pubmed.ncbi.nlm.nih.gov/37395124/' },
  { topic: 8, title: 'Watson, Robinson. Br J Nutr, 1965', url: 'https://www.cambridge.org/core/services/aop-cambridge-core/content/view/D530ADD8FAFE13994303CFC103F059D4/S0007114565000235a.pdf/variations_in_bodyweight_of_young_women_during_the_menstrual_cycle.pdf' },
];
