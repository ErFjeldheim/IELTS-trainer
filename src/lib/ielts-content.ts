export interface Task1ChartData {
  chartType: "bar" | "table" | "line" | "pie";
  unit: string;
  categories: string[];
  series: Array<{
    name: string;
    values: number[];
  }>;
}

export interface WritingPrompt {
  id: string;
  taskType: "task1" | "task2";
  category: string;
  title: string;
  prompt: string;
  minWords: number;
  recommendedMinutes: number;
  tips: string[];
  chartData?: Task1ChartData;
}

export interface SpeakingPrompt {
  id: string;
  part: "part1" | "part2" | "part3";
  topic: string;
  title: string;
  instructions: string;
  questions: string[];
  prepSeconds: number;
  speakSeconds: number;
  band65Tips: string[];
}

export interface ReadingQuestion {
  id: string;
  type: "tfng" | "mcq" | "short";
  prompt: string;
  options?: string[];
  acceptedAnswers: string[];
  explanation: string;
}

export interface ReadingPassage {
  id: string;
  title: string;
  topic: string;
  recommendedMinutes: number;
  paragraphs: Array<{ label: string; text: string }>;
  questions: ReadingQuestion[];
}

export interface ListeningTurn {
  speaker: string;
  role: "female" | "male" | "lecturer";
  accent?: "gb" | "au" | "us";
  text: string;
}

export interface ListeningExercise {
  id: string;
  section: string;
  title: string;
  context: string;
  turns: ListeningTurn[];
  questions: ReadingQuestion[];
}

export const WRITING_PROMPTS: WritingPrompt[] = [
  {
    id: "t1-nordic-renewables",
    taskType: "task1",
    category: "Bar Chart & Comparison",
    title: "Electricity Generation from Renewables (2010–2024)",
    prompt:
      "The chart below shows the percentage of total electricity generated from renewable sources in four European countries in 2010, 2017, and 2024. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    minWords: 150,
    recommendedMinutes: 20,
    tips: [
      "Start with a 1-sentence paraphrase of the prompt.",
      "Always write a clear Overview paragraph summarizing the biggest trends without listing every number.",
      "Group data logically (e.g., leaders vs. rapid climbers) and cite accurate figures with units (%).",
    ],
    chartData: {
      chartType: "bar",
      unit: "%",
      categories: ["Norway", "Denmark", "Germany", "United Kingdom"],
      series: [
        { name: "2010", values: [96, 32, 17, 7] },
        { name: "2017", values: [98, 61, 34, 29] },
        { name: "2024", values: [99, 82, 56, 48] },
      ],
    },
  },
  {
    id: "t1-university-spending",
    taskType: "task1",
    category: "Table Comparison",
    title: "Annual University Budget Allocation (2015 vs 2025)",
    prompt:
      "The table below compares the proportion of annual funding allocated to five budget categories at a European public university in 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    minWords: 150,
    recommendedMinutes: 20,
    tips: [
      "Identify the largest and smallest categories immediately in your Overview.",
      "Highlight what increased sharply (Digital Infrastructure, Research Grants) vs. what declined (Print Library, Administration).",
      "Avoid speculating *why* the budget changed—only report what the data shows.",
    ],
    chartData: {
      chartType: "table",
      unit: "%",
      categories: [
        "Teaching Staff Salaries",
        "Research Grants",
        "Digital Infrastructure",
        "Campus Maintenance",
        "Print Library & Admin",
      ],
      series: [
        { name: "2015 (%)", values: [46, 22, 8, 14, 10] },
        { name: "2025 (%)", values: [41, 29, 17, 9, 4] },
      ],
    },
  },
  {
    id: "t1-commuting-modes",
    taskType: "task1",
    category: "Bar Chart Comparison",
    title: "Primary Commuting Modes in Three Cities (2024)",
    prompt:
      "The chart compares the percentage of adult commuters using four main modes of transport in Oslo, Amsterdam, and Manchester in 2024. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    minWords: 150,
    recommendedMinutes: 20,
    tips: [
      "Compare dominant modes across cities (e.g., cycling in Amsterdam vs. public transit in Oslo vs. private cars in Manchester).",
      "Use comparative structures: 'whereas', 'in contrast', 'nearly twice as high as'.",
      "Aim for 170–190 words so you comfortably pass the 150-word minimum.",
    ],
    chartData: {
      chartType: "bar",
      unit: "%",
      categories: ["Public Transit", "Private Car", "Cycling", "Walking"],
      series: [
        { name: "Oslo", values: [48, 24, 14, 14] },
        { name: "Amsterdam", values: [26, 21, 41, 12] },
        { name: "Manchester", values: [27, 54, 7, 12] },
      ],
    },
  },
  {
    id: "t1-student-mobility-line",
    taskType: "task1",
    category: "Line Graph — Change Over Time",
    title: "International University Enrollment by Region (2005–2025)",
    prompt:
      "The line graph illustrates the number of international university students (in thousands) enrolled in four host regions between 2005 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    minWords: 150,
    recommendedMinutes: 20,
    tips: [
      "Use dynamic trend verbs ('climbed steadily', 'surged sharply', 'overtook', 'levelled off').",
      "Mention key turning points (e.g., Europe overtaking North America after 2020) in your Overview.",
      "Group trajectories instead of describing every single year mechanically.",
    ],
    chartData: {
      chartType: "line",
      unit: "thousands",
      categories: ["2005", "2010", "2015", "2020", "2025"],
      series: [
        { name: "Europe", values: [420, 560, 720, 910, 1180] },
        { name: "North America", values: [680, 790, 940, 1020, 1050] },
        { name: "Asia-Pacific", values: [210, 340, 510, 690, 920] },
        { name: "Latin America", values: [60, 85, 110, 130, 175] },
      ],
    },
  },
  {
    id: "t1-energy-mix-pie",
    taskType: "task1",
    category: "Pie Charts — Proportion Shift",
    title: "Household Heating Sources in a Nordic Town (2000 vs 2025)",
    prompt:
      "The two pie charts compare the percentage share of five primary household heating sources in a Nordic municipality in 2000 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    minWords: 150,
    recommendedMinutes: 20,
    tips: [
      "Use proportion language ('accounted for nearly half', 'comprised a quarter', 'shrank to just 4%').",
      "Contrast the collapse of heating oil with the dramatic rise of heat pumps and district heating.",
      "Double-check that your Overview highlights the overall shift from fossil fuels to electric/district systems.",
    ],
    chartData: {
      chartType: "pie",
      unit: "%",
      categories: [
        "Heat Pumps",
        "District Heating",
        "Direct Electric",
        "Wood / Biomass",
        "Heating Oil",
      ],
      series: [
        { name: "Year 2000 (%)", values: [8, 16, 32, 18, 26] },
        { name: "Year 2025 (%)", values: [44, 29, 15, 10, 2] },
      ],
    },
  },
  {
    id: "t2-ai-education",
    taskType: "task2",
    category: "Opinion (Agree / Disagree)",
    title: "AI Tools in University Assessment",
    prompt:
      "Some educators argue that universities should ban generative artificial intelligence tools because they prevent students from developing independent critical thinking skills. Others believe students should be taught how to use these tools responsibly. To what extent do you agree or disagree?",
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      "State a clear position in your introduction AND keep it consistent in your conclusion.",
      "Use a 4-paragraph structure: Intro → Body 1 (main argument + example) → Body 2 (second argument or concession + rebuttal) → Conclusion.",
      "Aim for 275–310 words with varied complex sentences (although, whereas, which, provided that).",
    ],
  },
  {
    id: "t2-remote-work-cities",
    taskType: "task2",
    category: "Advantages & Disadvantages",
    title: "Shift Toward Remote Work",
    prompt:
      "In many countries, an increasing number of companies allow employees to work remotely for most of the week. Do the advantages of this development outweigh the disadvantages?",
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      "Explicitly answer whether the advantages *outweigh* the disadvantages—do not leave it ambiguous.",
      "Cover both sides, giving stronger development to the side you support.",
      "Use academic collocations: 'commuting congestion', 'work-life balance', 'spontaneous collaboration'.",
    ],
  },
  {
    id: "t2-public-transport-funding",
    taskType: "task2",
    category: "Discussion (Both Views)",
    title: "Public Transport vs. Road Expansion",
    prompt:
      "Some people think governments should invest primarily in expanding public transport networks to solve traffic congestion, while others believe building wider roads and highways is more effective. Discuss both views and give your own opinion.",
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      "Discuss BOTH views fairly (one body paragraph each) and make your own opinion unmistakable.",
      "Support claims with concrete, realistic examples (e.g., induced demand on highways, high-capacity rail).",
      "Avoid repeating 'traffic jam'—vary with 'urban congestion', 'gridlock', 'vehicular emissions'.",
    ],
  },
  {
    id: "t2-youth-housing",
    taskType: "task2",
    category: "Problem & Solution",
    title: "Rising Housing Costs in Major Cities",
    prompt:
      "In many major cities around the world, housing has become increasingly unaffordable for young adults and families. What are the main causes of this problem, and what measures can governments take to address it?",
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      "Dedicate Body 1 to 2 clear causes and Body 2 to 2 matching, realistic solutions.",
      "Link causes to solutions smoothly using cohesive devices ('Consequently', 'To counteract this trend').",
      "Check subject-verb agreement and articles ('a', 'an', 'the') during the final 3 minutes.",
    ],
  },
];

export const SPEAKING_PROMPTS: SpeakingPrompt[] = [
  {
    id: "sp-p1-study-routine",
    part: "part1",
    topic: "Work, Studies & Daily Routine",
    title: "Part 1: Studies & Productivity",
    instructions:
      "Answer all four examiner questions naturally in one continuous recording (or focus on 2–3 sentences per question). Aim for 60–90 seconds total.",
    questions: [
      "What are you currently studying or working on, and why did you choose that field?",
      "Do you prefer studying or working in the morning or late at night?",
      "How do you usually stay focused when you have a tight deadline?",
      "Is there a new skill you would like to learn in the next few years?",
    ],
    prepSeconds: 15,
    speakSeconds: 90,
    band65Tips: [
      "Avoid one-word answers—always give Reason + Example.",
      "Use natural fillers ('Well, to be honest...', 'I'd say that...') instead of long silent pauses.",
      "Show tense control: past ('I chose it because...'), present, and future ('I'd love to...').",
    ],
  },
  {
    id: "sp-p2-useful-skill",
    part: "part2",
    topic: "Cue Card — Learning & Achievement",
    title: "Part 2: A Useful Skill You Learned",
    instructions:
      "You have 1 minute to prepare brief bullet-point notes, then speak continuously for 1.5 to 2 minutes covering all points on the cue card.",
    questions: [
      "Describe a practical skill you learned that has been very useful in your life.",
      "• What the skill is and when you learned it",
      "• How you learned it (and who helped you)",
      "• What difficulties you faced while learning it",
      "• And explain why this skill is important to you now",
    ],
    prepSeconds: 60,
    speakSeconds: 120,
    band65Tips: [
      "Speak for at least 90–120 seconds—stopping at 45 seconds caps Fluency & Coherence.",
      "Follow a mini-story arc: Background → Challenge → Turning point → Current impact.",
      "Signpost transitions clearly: 'Turning to how I learned it...', 'What made it tricky was...'.",
    ],
  },
  {
    id: "sp-p2-memorable-place",
    part: "part2",
    topic: "Cue Card — Environment & Places",
    title: "Part 2: A Quiet Place You Enjoy Visiting",
    instructions:
      "Prepare for 1 minute using the scratchpad, then speak for 2 minutes describing the place vividly.",
    questions: [
      "Describe a quiet or peaceful place where you like to spend time.",
      "• Where this place is located",
      "• How often you go there and who you go with",
      "• What you usually do when you are there",
      "• And explain why you find this place so relaxing",
    ],
    prepSeconds: 60,
    speakSeconds: 120,
    band65Tips: [
      "Use sensory vocabulary ('crisp air', 'scenic overlook', 'a welcome escape from screen fatigue').",
      "Compare it to busier places using complex grammar ('Whereas city cafés can feel overwhelming...').",
    ],
  },
  {
    id: "sp-p3-tech-society",
    part: "part3",
    topic: "Abstract Discussion — Technology & Work",
    title: "Part 3: Automation & Future Careers",
    instructions:
      "Respond analytically to these abstract IELTS Part 3 questions. Avoid talking only about yourself—discuss society, trends, and trade-offs.",
    questions: [
      "How has technology changed the skills employers value most compared to 20 years ago?",
      "Do you think automation will create more jobs than it replaces in the long run?",
      "Should governments be responsible for retraining workers whose jobs are affected by AI?",
    ],
    prepSeconds: 20,
    speakSeconds: 120,
    band65Tips: [
      "Use the P-E-E-C structure: Point → Explanation → Example → Contrast/Counter-view.",
      "Use hedging language ('tend to', 'is likely to', 'to a certain extent')—classic Band 7+ academic style.",
    ],
  },
];

export const READING_PASSAGES: ReadingPassage[] = [
  {
    id: "rd-urban-heat",
    title: "Cooling the Concrete Jungle: Urban Forests and Microclimates",
    topic: "Environmental Science & Urban Planning",
    recommendedMinutes: 15,
    paragraphs: [
      {
        label: "A",
        text: "As global urbanization accelerates, metropolitan regions are increasingly affected by the Urban Heat Island (UHI) effect, a phenomenon in which densely built areas record temperatures between 2°C and 6°C higher than surrounding rural landscapes. Asphalt roads, dark rooftops, and heat-retaining masonry absorb solar radiation throughout the day and release it slowly after sunset, preventing nocturnal cooling and amplifying the health risks of summer heatwaves.",
      },
      {
        label: "B",
        text: "For decades, municipal engineers relied predominantly on mechanical cooling and reflective building coatings to counteract excess warmth. While white 'cool roofs' can reduce indoor peak temperatures by up to 3°C, recent field studies in Melbourne and Zurich indicate that reflective surfaces alone cannot replicate the multifaceted cooling provided by urban tree canopies. Trees lower ambient temperatures through two simultaneous mechanisms: direct shading of paved surfaces and evapotranspiration, a biological process in which water vapor released from leaves absorbs surrounding thermal energy.",
      },
      {
        label: "C",
        text: "However, urban forestry is far from a simple matter of planting as many saplings as possible. A 2023 longitudinal survey conducted across twelve European cities found that nearly 35% of newly planted street trees died within five years due to compacted soil, road-salt runoff, and insufficient root volume. Dr. Astrid Lindholm, an urban ecologist in Gothenburg, notes that species diversity is equally critical: monoculture avenues composed of a single tree species are far more vulnerable to invasive pests and sudden climate shifts.",
      },
      {
        label: "D",
        text: "Spatial distribution also determines how effectively greenery cools a neighborhood. Satellite thermal imaging reveals that a single large central park creates an intense cooling zone locally, yet its temperature benefit rarely extends more than 300 meters beyond its perimeter. By contrast, networks of smaller 'pocket parks', vegetated tram corridors, and tree-lined residential streets distribute shade more equitably across low-income districts that historically suffer the highest heat exposure.",
      },
      {
        label: "E",
        text: "Despite upfront installation and irrigation expenses, cost-benefit analyses consistently favor green infrastructure over purely technological fixes. Over a thirty-year lifecycle, mature urban trees reduce municipal stormwater runoff, lower residential air-conditioning demand during peak electricity hours, and filter airborne particulate matter. Planners increasingly view urban canopies not as decorative amenities, but as essential climate-resilience utilities comparable to water mains and public transit.",
      },
    ],
    questions: [
      {
        id: "q1",
        type: "tfng",
        prompt:
          "The Urban Heat Island effect causes cities to cool down more rapidly at night than rural areas.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        acceptedAnswers: ["FALSE"],
        explanation:
          "Paragraph A states that masonry and asphalt release absorbed heat slowly after sunset, 'preventing nocturnal cooling'—the opposite of cooling down more rapidly.",
      },
      {
        id: "q2",
        type: "tfng",
        prompt:
          "Reflective white roofs have been shown to completely eliminate the need for urban trees in Melbourne.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        acceptedAnswers: ["FALSE"],
        explanation:
          "Paragraph B explicitly says reflective surfaces alone 'cannot replicate the multifaceted cooling provided by urban tree canopies'.",
      },
      {
        id: "q3",
        type: "tfng",
        prompt:
          "Gothenburg currently has the highest tree survival rate among European cities.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        acceptedAnswers: ["NOT GIVEN"],
        explanation:
          "Paragraph C mentions Dr. Astrid Lindholm works in Gothenburg, but gives no ranking or survival rate for Gothenburg itself.",
      },
      {
        id: "q4",
        type: "mcq",
        prompt:
          "According to Paragraph C, what was a major finding of the 2023 European survey?",
        options: [
          "Over half of European cities banned road salt near street trees.",
          "Roughly a third of newly planted street trees failed to survive five years.",
          "Mature trees require twice as much irrigation as young saplings.",
          "Invasive pests were responsible for all urban tree deaths.",
        ],
        acceptedAnswers: [
          "Roughly a third of newly planted street trees failed to survive five years.",
        ],
        explanation:
          "Paragraph C reports that 'nearly 35% of newly planted street trees died within five years' (~one third).",
      },
      {
        id: "q5",
        type: "mcq",
        prompt:
          "Which paragraph explains why scattered small green spaces can be more equitable than one large park?",
        options: ["Paragraph A", "Paragraph B", "Paragraph C", "Paragraph D", "Paragraph E"],
        acceptedAnswers: ["Paragraph D"],
        explanation:
          "Paragraph D contrasts a single central park (cooling limited to 300m) with pocket parks and tree-lined streets distributing shade equitably.",
      },
      {
        id: "q6",
        type: "short",
        prompt:
          "NO MORE THAN TWO WORDS: What biological process in leaves absorbs heat by releasing water vapor? (Paragraph B)",
        acceptedAnswers: ["evapotranspiration"],
        explanation:
          "Paragraph B defines 'evapotranspiration' as the biological process in which water vapor released from leaves absorbs surrounding thermal energy.",
      },
      {
        id: "q7",
        type: "short",
        prompt:
          "NO MORE THAN TWO WORDS AND/OR A NUMBER: Beyond how many meters does a large central park's cooling effect rarely extend? (Paragraph D)",
        acceptedAnswers: ["300 meters", "300 metres", "300m", "300"],
        explanation:
          "Paragraph D states the temperature benefit 'rarely extends more than 300 meters beyond its perimeter'.",
      },
      {
        id: "q8",
        type: "tfng",
        prompt:
          "Over a thirty-year period, urban trees help decrease peak-hour household electricity usage for cooling.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        acceptedAnswers: ["TRUE"],
        explanation:
          "Paragraph E notes that over a thirty-year lifecycle, mature trees 'lower residential air-conditioning demand during peak electricity hours'.",
      },
    ],
  },
  {
    id: "rd-sleep-memory",
    title: "The Architecture of Sleep and Memory Consolidation",
    topic: "Cognitive Neuroscience",
    recommendedMinutes: 15,
    paragraphs: [
      {
        label: "A",
        text: "For much of the twentieth century, sleep was widely regarded by physiologists as a passive state of neural shutdown designed merely to conserve energy. Advances in electroencephalography (EEG) and functional brain imaging have overturned that view, revealing that the sleeping brain executes highly structured electrical cycles essential for learning, emotional regulation, and metabolic housekeeping.",
      },
      {
        label: "B",
        text: "Human sleep alternates every 90 minutes between Non-Rapid Eye Movement (NREM) sleep and Rapid Eye Movement (REM) sleep. During deep NREM stages—often called slow-wave sleep—synchronized brain waves coordinate communication between the hippocampus, which temporarily holds newly acquired facts, and the neocortex, where long-term memories are permanently integrated. Without adequate slow-wave sleep, newly studied vocabulary or lecture concepts decay far more rapidly.",
      },
      {
        label: "C",
        text: "REM sleep, which becomes proportionally longer during the final hours before waking, appears to play a complementary role. Rather than simply locking in isolated facts, REM activity strengthens associative links between new information and pre-existing knowledge, helping learners spot hidden patterns and solve unfamiliar problems. In one controlled experiment, participants who slept after practicing a mathematical puzzle were more than twice as likely to discover a shortcut rule as those who stayed awake for an equivalent interval.",
      },
      {
        label: "D",
        text: "These findings carry practical consequences for university students who routinely sacrifice sleep for late-night 'cramming' sessions before exams. Neuroscientist Dr. Kenji Sato argues that cutting sleep from eight hours to five disproportionately eliminates the late-morning REM cycles while also impairing next-day attention in the prefrontal cortex. Even a single night of severe sleep deprivation reduces the hippocampus's capacity to encode new memories by roughly 40%.",
      },
    ],
    questions: [
      {
        id: "q1",
        type: "tfng",
        prompt:
          "Modern brain imaging supports the early twentieth-century view that the brain shuts down passively during sleep.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        acceptedAnswers: ["FALSE"],
        explanation:
          "Paragraph A says EEG and functional brain imaging 'have overturned that view'.",
      },
      {
        id: "q2",
        type: "tfng",
        prompt:
          "One full cycle alternating between NREM and REM sleep lasts approximately an hour and a half.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        acceptedAnswers: ["TRUE"],
        explanation:
          "Paragraph B states human sleep 'alternates every 90 minutes between Non-Rapid Eye Movement (NREM) sleep and Rapid Eye Movement (REM) sleep'.",
      },
      {
        id: "q3",
        type: "mcq",
        prompt: "What is the primary role of REM sleep according to Paragraph C?",
        options: [
          "Conserving physical energy for muscles",
          "Deleting inaccurate facts from the hippocampus",
          "Connecting new learning with existing knowledge to aid insight",
          "Replacing slow-wave sleep in people who study late",
        ],
        acceptedAnswers: [
          "Connecting new learning with existing knowledge to aid insight",
        ],
        explanation:
          "Paragraph C explains REM strengthens associative links between new information and pre-existing knowledge, aiding pattern recognition and problem solving.",
      },
      {
        id: "q4",
        type: "short",
        prompt:
          "ONE WORD ONLY: Which brain region temporarily stores newly acquired facts before transferring them? (Paragraph B)",
        acceptedAnswers: ["hippocampus"],
        explanation:
          "Paragraph B identifies the 'hippocampus' as the region that temporarily holds newly acquired facts.",
      },
      {
        id: "q5",
        type: "tfng",
        prompt:
          "Caffeine completely reverses the 40% reduction in memory encoding caused by sleep deprivation.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        acceptedAnswers: ["NOT GIVEN"],
        explanation: "Caffeine is never mentioned anywhere in the passage.",
      },
      {
        id: "q6",
        type: "short",
        prompt:
          "ONE NUMBER / PERCENTAGE: By approximately how much does one night of severe sleep deprivation reduce memory encoding capacity? (Paragraph D)",
        acceptedAnswers: ["40%", "40", "40 percent"],
        explanation:
          "Paragraph D states a single night of severe sleep deprivation reduces the hippocampus's encoding capacity by 'roughly 40%'.",
      },
    ],
  },
  {
    id: "rd-microplastics-oceans",
    title: "Invisible Currents: Tracking Deep-Sea Microplastics",
    topic: "Marine Science & Environmental Policy",
    recommendedMinutes: 15,
    paragraphs: [
      {
        label: "A",
        text: "For over two decades, oceanographic surveys focused heavily on floating surface accumulations such as the Great Pacific Garbage Patch, creating the widespread impression that marine plastic pollution is primarily a surface-water phenomenon. Yet total tonnage estimates derived from surface trawls consistently accounted for less than two percent of the plastic believed to enter the oceans each year, leaving scientists searching for what became known as the 'missing plastic sink'.",
      },
      {
        label: "B",
        text: "Recent sediment-core expeditions conducted off the coasts of Italy, Norway, and Japan have largely resolved this discrepancy. Rather than remaining buoyant indefinitely, microscopic plastic fibers—shed mainly from synthetic textiles during domestic laundering—become colonized by algae and bacteria within weeks. This biological coating, known as a biofilm, increases particle density until the fragments sink down continental slopes and settle in deep-sea trenches thousands of meters below the surface.",
      },
      {
        label: "C",
        text: "Once on the seafloor, microplastics are not distributed uniformly. Dr. Matteo Conti and colleagues demonstrated in a 2024 flume-tank study that bottom-hugging thermohaline currents sweep lightweight fibers into biodiversity hotspots—ironically the exact same nutrient-rich seafloor canyons where deep-sea corals and filter-feeding sponges thrive. Although laboratory trials confirm that ingesting fibers reduces growth rates in juvenile shellfish, Conti cautions that extrapolating tank results directly to open-ocean ecosystems remains scientifically premature.",
      },
      {
        label: "D",
        text: "Given the prohibitive cost and ecological disruption of dredging deep-sea sediments, policy researchers overwhelmingly argue that upstream interception is the only realistic remedy. Installing fine-mesh microfibre filters in residential washing machines—already mandated in new machines sold in France from 2025—can capture up to 80 percent of synthetic lint before wastewater ever reaches rivers. Critics initially feared filter maintenance would deter consumers, yet pilot households in Lyon reported high compliance when indicator lights signaled cartridge cleaning.",
      },
      {
        label: "E",
        text: "Ultimately, reducing oceanic microplastics requires rethinking textile durability as much as wastewater hardware. Fast-fashion garments woven from loosely twisted polyester yarns shed several times more fibers per wash than tightly spun natural or recycled fabrics. Without binding manufacturing standards alongside filtration laws, technological fixes alone will merely slow, rather than reverse, accumulation on the ocean floor.",
      },
    ],
    questions: [
      {
        id: "q1",
        type: "tfng",
        prompt:
          "YES / NO / NOT GIVEN: Surface-water surveys successfully located the vast majority of plastic estimated to enter the oceans annually.",
        options: ["YES", "NO", "NOT GIVEN"],
        acceptedAnswers: ["NO"],
        explanation:
          "Paragraph A states surface trawls 'consistently accounted for less than two percent' of the plastic entering the oceans each year.",
      },
      {
        id: "q2",
        type: "tfng",
        prompt:
          "YES / NO / NOT GIVEN: Dr. Matteo Conti believes laboratory shellfish trials already prove exactly how open-ocean ecosystems will react to microplastics.",
        options: ["YES", "NO", "NOT GIVEN"],
        acceptedAnswers: ["NO"],
        explanation:
          "Paragraph C explicitly states that 'Conti cautions that extrapolating tank results directly to open-ocean ecosystems remains scientifically premature'.",
      },
      {
        id: "q3",
        type: "tfng",
        prompt:
          "YES / NO / NOT GIVEN: The writer believes filtration laws alone are insufficient without stricter textile manufacturing standards.",
        options: ["YES", "NO", "NOT GIVEN"],
        acceptedAnswers: ["YES"],
        explanation:
          "Paragraph E concludes that 'Without binding manufacturing standards alongside filtration laws, technological fixes alone will merely slow, rather than reverse, accumulation'.",
      },
      {
        id: "q4",
        type: "tfng",
        prompt:
          "YES / NO / NOT GIVEN: Norway has already enacted a national law requiring microfibre filters in all new washing machines.",
        options: ["YES", "NO", "NOT GIVEN"],
        acceptedAnswers: ["NOT GIVEN"],
        explanation:
          "Paragraph B mentions sediment cores off Norway and Paragraph D mentions France's 2025 mandate, but says nothing about a Norwegian washing-machine law.",
      },
      {
        id: "q5",
        type: "mcq",
        prompt: "MATCHING HEADINGS: Which heading best summarizes Paragraph B?",
        options: [
          "The economic cost of removing debris from ocean trenches",
          "How microscopic fibers become heavy enough to sink to the seafloor",
          "Why synthetic clothing is more popular than natural wool",
          "Comparing plastic density in Japan and Italy",
        ],
        acceptedAnswers: [
          "How microscopic fibers become heavy enough to sink to the seafloor",
        ],
        explanation:
          "Paragraph B explains how biofilms of algae and bacteria coat synthetic fibers, increasing density so they sink into deep-sea trenches.",
      },
      {
        id: "q6",
        type: "mcq",
        prompt: "MATCHING HEADINGS: Which heading best summarizes Paragraph D?",
        options: [
          "Promising upstream capture technology and consumer adoption",
          "Why deep-sea dredging succeeded in France",
          "How thermohaline currents nourish deep-sea corals",
          "The failure of household filter pilots in Lyon",
        ],
        acceptedAnswers: [
          "Promising upstream capture technology and consumer adoption",
        ],
        explanation:
          "Paragraph D rejects dredging and highlights residential washing-machine filters (capturing up to 80%) and high user compliance in Lyon.",
      },
      {
        id: "q7",
        type: "short",
        prompt:
          "ONE WORD ONLY: What biological layer of algae and bacteria coats plastic fibers and makes them sink? (Paragraph B)",
        acceptedAnswers: ["biofilm", "a biofilm"],
        explanation:
          "Paragraph B states 'This biological coating, known as a biofilm, increases particle density'.",
      },
      {
        id: "q8",
        type: "short",
        prompt:
          "NO MORE THAN TWO WORDS AND/OR A NUMBER: Up to what percentage of synthetic lint can residential washing-machine filters capture? (Paragraph D)",
        acceptedAnswers: ["80 percent", "80%", "80"],
        explanation:
          "Paragraph D states fine-mesh filters 'can capture up to 80 percent of synthetic lint'.",
      },
    ],
  },
];

export const LISTENING_EXERCISES: ListeningExercise[] = [
  {
    id: "ls-sec1-campus-housing",
    section: "Section 1 — Form Completion (AU + GB Accents)",
    title: "Booking University Residence Accommodation",
    context:
      "You will hear an Australian university housing officer speaking with an incoming postgraduate student about booking a studio room. Pay close attention to exact spelling, codes, dates, and self-corrections.",
    turns: [
      {
        speaker: "Claire (Housing Officer)",
        role: "female",
        accent: "au",
        text: "Good morning, University Accommodation Services, Claire speaking. How can I help you today?",
      },
      {
        speaker: "Henrik",
        role: "male",
        accent: "gb",
        text: "Hi Claire. I'm starting my master's degree in September and I'd like to finalize my room booking at Northgate Hall.",
      },
      {
        speaker: "Claire (Housing Officer)",
        role: "female",
        accent: "au",
        text: "Certainly! Let me open your application form. Could you spell your surname for me, please?",
      },
      {
        speaker: "Henrik",
        role: "male",
        accent: "gb",
        text: "Yes, it's Lindquist. That's L-I-N-D-Q-U-I-S-T.",
      },
      {
        speaker: "Claire (Housing Officer)",
        role: "female",
        accent: "au",
        text: "Got it, L-I-N-D-Q-U-I-S-T. Now I see you were provisionally assigned to studio B47, is that right? Oh, hang on—B47 is undergoing window repairs in August, so I've moved you across the corridor to C48. It has the exact same desk and kitchen layout, just facing the courtyard.",
      },
      {
        speaker: "Henrik",
        role: "male",
        accent: "gb",
        text: "C48 facing the courtyard sounds even quieter, thanks! And can I check the monthly rent? The brochure said 620 pounds per month.",
      },
      {
        speaker: "Claire (Housing Officer)",
        role: "female",
        accent: "au",
        text: "Ah, 620 was last academic year's rate. From this autumn, studio rent is 645 pounds per month, which includes heating, high-speed internet, and bicycle storage. Electricity is included too, so there are no surprise bills.",
      },
      {
        speaker: "Henrik",
        role: "male",
        accent: "gb",
        text: "That's still reasonable. When is the earliest date I can collect my keys? I fly in on August 12th, though I'm staying with a friend for two nights first.",
      },
      {
        speaker: "Claire (Housing Officer)",
        role: "female",
        accent: "au",
        text: "Perfect—your lease starts on August 14th, and the reception desk opens at 9:30 a.m. Just bring your passport and a printed confirmation letter. Also, if you want a bedding pack, please tick the box online at least five days beforehand—it's 38 pounds.",
      },
    ],
    questions: [
      {
        id: "s1q1",
        type: "short",
        prompt: "SURNAME (exact spelling): ________________",
        acceptedAnswers: ["lindquist"],
        explanation:
          "Henrik spells his surname letter by letter: L-I-N-D-Q-U-I-S-T.",
      },
      {
        id: "s1q2",
        type: "short",
        prompt: "Assigned Studio Code (e.g., A12): ________________",
        acceptedAnswers: ["c48", "studio c48"],
        explanation:
          "B47 is a distractor (undergoing window repairs); Claire moves Henrik to C48.",
      },
      {
        id: "s1q3",
        type: "short",
        prompt: "Current Monthly Rent (in £): ________________",
        acceptedAnswers: ["645", "£645", "645 pounds"],
        explanation:
          "£620 was last year's rate; the updated autumn rate is £645 per month.",
      },
      {
        id: "s1q4",
        type: "short",
        prompt: "Lease Start / Key Collection Date: ________________",
        acceptedAnswers: [
          "august 14",
          "august 14th",
          "14 august",
          "14th august",
        ],
        explanation:
          "August 12th is when he flies in (distractor); his lease starts on August 14th.",
      },
      {
        id: "s1q5",
        type: "short",
        prompt: "ONE WORD ONLY: Besides his passport, Henrik must bring a printed ________________ letter.",
        acceptedAnswers: ["confirmation"],
        explanation:
          "Claire says 'bring your passport and a printed confirmation letter'.",
      },
      {
        id: "s1q6",
        type: "short",
        prompt: "Cost of optional bedding pack (in £): ________________",
        acceptedAnswers: ["38", "£38", "38 pounds"],
        explanation:
          "Claire states the optional bedding pack is 38 pounds.",
      },
    ],
  },
  {
    id: "ls-sec3-research-project",
    section: "Section 3 — Academic Discussion (GB + US Accents)",
    title: "Planning a Renewable Microgrid Field Study",
    context:
      "You will hear two engineering students, Maya (British) and Jonas (North American), discussing their university group research project feedback.",
    turns: [
      {
        speaker: "Maya",
        role: "female",
        accent: "gb",
        text: "Hi Jonas, thanks for meeting before the seminar. Have you looked at Dr. Patel's feedback on our microgrid proposal?",
      },
      {
        speaker: "Jonas",
        role: "male",
        accent: "us",
        text: "Yes, I read it this morning. She liked our comparison between solar panels and small-scale wind turbines, but she said our survey sample of 30 households is too narrow. She wants us to expand it to at least 75 households before Friday.",
      },
      {
        speaker: "Maya",
        role: "female",
        accent: "gb",
        text: "Seventy-five is manageable if we contact the community center in North Harbor as well. By the way, did she approve our request to borrow the thermal camera from the lab?",
      },
      {
        speaker: "Jonas",
        role: "male",
        accent: "us",
        text: "Not the thermal camera—the architecture department booked it all month. Instead, we can sign out two portable power-quality loggers starting on Tuesday morning, as long as we return them by 4:30 p.m. on Thursday.",
      },
      {
        speaker: "Maya",
        role: "female",
        accent: "gb",
        text: "Okay, good to know. What about the literature review? I was planning to include four journal articles from 2012, since they cover battery storage basics.",
      },
      {
        speaker: "Jonas",
        role: "male",
        accent: "us",
        text: "Actually, Dr. Patel specifically warned against relying on older battery data because lithium-iron-phosphate costs dropped dramatically after 2020. She suggested replacing at least two of them with studies published within the last four years.",
      },
      {
        speaker: "Maya",
        role: "female",
        accent: "gb",
        text: "Fair point. And for the final presentation on December 18th, we only get 12 minutes plus three minutes for questions, right?",
      },
      {
        speaker: "Jonas",
        role: "male",
        accent: "us",
        text: "Wait—she updated the schedule! Because two groups dropped out, each team now has 15 minutes to present, followed by five minutes of Q and A. Let's put the cost-breakdown chart near the end so it stays fresh in the examiners' minds.",
      },
    ],
    questions: [
      {
        id: "lq1",
        type: "short",
        prompt:
          "How many households does Dr. Patel want the students to survey at minimum?",
        acceptedAnswers: ["75", "seventy-five", "seventy five", "75 households"],
        explanation:
          "Jonas says Dr. Patel felt 30 was too narrow and wants them to expand to 'at least 75 households'. (30 is a classic IELTS distractor!)",
      },
      {
        id: "lq2",
        type: "mcq",
        prompt: "Why can the students NOT borrow the thermal camera?",
        options: [
          "It is broken and awaiting repair.",
          "The architecture department has reserved it for the whole month.",
          "Dr. Patel thinks it is irrelevant to microgrids.",
          "They missed the Tuesday booking deadline.",
        ],
        acceptedAnswers: [
          "The architecture department has reserved it for the whole month.",
        ],
        explanation:
          "Jonas says 'the architecture department booked it all month'.",
      },
      {
        id: "lq3",
        type: "short",
        prompt:
          "What day must the students return the portable power-quality loggers?",
        acceptedAnswers: ["thursday", "thursday 4:30", "thursday at 4:30"],
        explanation:
          "They can sign them out Tuesday morning and must return them by 4:30 p.m. on Thursday.",
      },
      {
        id: "lq4",
        type: "mcq",
        prompt:
          "Why does Dr. Patel advise replacing older 2012 battery articles?",
        options: [
          "The journals are no longer available in the library.",
          "Battery storage costs fell significantly after 2020.",
          "Wind turbines do not require battery storage.",
          "The articles focused only on North Harbor.",
        ],
        acceptedAnswers: [
          "Battery storage costs fell significantly after 2020.",
        ],
        explanation:
          "Jonas explains that 'lithium-iron-phosphate costs dropped dramatically after 2020'.",
      },
      {
        id: "lq5",
        type: "short",
        prompt:
          "How many minutes will each team now have to present (excluding Q&A)?",
        acceptedAnswers: ["15", "15 minutes", "fifteen", "fifteen minutes"],
        explanation:
          "Classic IELTS self-correction: Maya asks about 12 minutes, and Jonas corrects her—because two groups dropped out, they now have 15 minutes.",
      },
      {
        id: "lq6",
        type: "mcq",
        prompt: "Where does Jonas suggest placing the cost-breakdown chart?",
        options: [
          "On the opening slide",
          "Inside the appendix only",
          "Near the end of the presentation",
          "During the literature review",
        ],
        acceptedAnswers: ["Near the end of the presentation"],
        explanation:
          "Jonas suggests putting it 'near the end so it stays fresh in the examiners' minds'.",
      },
    ],
  },
  {
    id: "ls-sec4-arctic-shipping",
    section: "Section 4 — University Lecture (AU Accent)",
    title: "Maritime Trade and Polar Navigation Challenges",
    context:
      "You will hear part of a university geography lecture (Australian accent) about seasonal shipping routes in the Arctic Ocean.",
    turns: [
      {
        speaker: "Lecturer",
        role: "lecturer",
        accent: "au",
        text: "Good afternoon, everyone. Today we are examining how melting sea ice is reshaping commercial shipping across the Arctic, particularly along the Northern Sea Route.",
      },
      {
        speaker: "Lecturer",
        role: "lecturer",
        accent: "au",
        text: "In theory, sailing between Rotterdam and Yokohama via the Arctic cuts travel distance by roughly 40 percent compared with the traditional Suez Canal route. That shorter voyage can save a container vessel between ten and twelve days at sea, significantly reducing fuel consumption.",
      },
      {
        speaker: "Lecturer",
        role: "lecturer",
        accent: "au",
        text: "However, maritime economists emphasize that distance alone does not guarantee profitability. First, sea-ice conditions remain highly unpredictable even in August and September, meaning vessels require reinforced hulls rated as ice-class, which are far more expensive to construct and insure.",
      },
      {
        speaker: "Lecturer",
        role: "lecturer",
        accent: "au",
        text: "Second, container shipping relies on strict just-in-time delivery schedules with frequent intermediate ports. Unlike the southern route—which connects major markets in India, Southeast Asia, and the Mediterranean—the Arctic coastline offers almost no large commercial hubs along the way. Consequently, bulk carriers transporting liquefied natural gas and minerals account for over 80 percent of Arctic cargo, rather than standard consumer container ships.",
      },
      {
        speaker: "Lecturer",
        role: "lecturer",
        accent: "au",
        text: "Finally, environmental scientists warn about black carbon, a dark soot emitted by heavy marine fuel oil. When black carbon settles on bright snow and ice, it lowers surface reflectivity and accelerates melting. In response, the International Maritime Organization introduced a ban on heavy fuel oil in Arctic waters, though full enforcement phases in gradually through 2029.",
      },
    ],
    questions: [
      {
        id: "lq1",
        type: "short",
        prompt:
          "By roughly what percentage can the Arctic route reduce distance between Rotterdam and Yokohama?",
        acceptedAnswers: ["40%", "40", "40 percent", "forty percent"],
        explanation:
          "The lecturer states it 'cuts travel distance by roughly 40 percent'.",
      },
      {
        id: "lq2",
        type: "short",
        prompt:
          "TWO WORDS: What kind of reinforced ship hulls are needed due to unpredictable sea ice?",
        acceptedAnswers: ["ice-class", "ice class", "reinforced hulls"],
        explanation:
          "The lecturer notes vessels require 'reinforced hulls rated as ice-class'.",
      },
      {
        id: "lq3",
        type: "mcq",
        prompt:
          "Why do standard consumer container ships rarely use the Arctic route?",
        options: [
          "They are legally prohibited from entering polar waters.",
          "There are almost no major commercial ports along the Arctic coastline.",
          "Fuel prices are higher in Rotterdam than in Asia.",
          "Container ships cannot travel faster than bulk carriers.",
        ],
        acceptedAnswers: [
          "There are almost no major commercial ports along the Arctic coastline.",
        ],
        explanation:
          "The lecturer contrasts the Suez route's intermediate markets with the Arctic coastline, which 'offers almost no large commercial hubs along the way'.",
      },
      {
        id: "lq4",
        type: "short",
        prompt:
          "Over what percentage of Arctic cargo is carried by bulk vessels transporting LNG and minerals?",
        acceptedAnswers: ["80%", "80", "80 percent", "eighty percent"],
        explanation:
          "The lecturer says bulk carriers 'account for over 80 percent of Arctic cargo'.",
      },
      {
        id: "lq5",
        type: "short",
        prompt:
          "TWO WORDS: What dark substance emitted by marine fuel oil accelerates ice melting when it lands on snow?",
        acceptedAnswers: ["black carbon"],
        explanation:
          "The lecturer explicitly defines 'black carbon' as a dark soot that lowers surface reflectivity and accelerates melting.",
      },
      {
        id: "lq6",
        type: "short",
        prompt:
          "YEAR ONLY: By what year does the IMO ban on heavy fuel oil reach full enforcement?",
        acceptedAnswers: ["2029"],
        explanation:
          "The lecturer concludes that 'full enforcement phases in gradually through 2029'.",
      },
    ],
  },
];
