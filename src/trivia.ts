export const SUPPORTED_LANGUAGES = ["en", "fr", "de"] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "en";

export const QUIZ_QUESTION_KEYS = [
  "question_1",
  "question_2",
  "question_3",
] as const;

export type QuestionKey = (typeof QUIZ_QUESTION_KEYS)[number];

interface LocalizedQuestion<T extends string> {
  readonly prompt: string;
  readonly choices: Readonly<Record<T, string>>;
}

interface Question<T extends string> {
  readonly correctAnswer: T;
  readonly choices: readonly T[];
  readonly translations: Readonly<Record<Language, LocalizedQuestion<T>>>;
}

function defineQuestion<
  const T extends readonly [string, ...string[]],
>(question: {
  readonly correctAnswer: T[number];
  readonly choices: T;
  readonly translations: Readonly<
    Record<Language, LocalizedQuestion<T[number]>>
  >;
}): Question<T[number]> {
  return question;
}

export const QUESTION_BANK = {
  question_1: defineQuestion({
    correctAnswer: "canberra",
    choices: ["canberra", "sydney", "melbourne"],
    translations: {
      en: {
        prompt: "What is the capital city of Australia?",
        choices: {
          canberra: "Canberra",
          sydney: "Sydney",
          melbourne: "Melbourne",
        },
      },
      fr: {
        prompt: "Quelle est la capitale de l'Australie ?",
        choices: {
          canberra: "Canberra",
          sydney: "Sydney",
          melbourne: "Melbourne",
        },
      },
      de: {
        prompt: "Wie heißt die Hauptstadt Australiens?",
        choices: {
          canberra: "Canberra",
          sydney: "Sydney",
          melbourne: "Melbourne",
        },
      },
    },
  }),
  question_2: defineQuestion({
    correctAnswer: "zero_celsius",
    choices: ["zero_celsius", "ten_celsius", "minus_ten_celsius"],
    translations: {
      en: {
        prompt:
          "At what temperature does pure water freeze at standard atmospheric pressure?",
        choices: {
          zero_celsius: "0 °C",
          ten_celsius: "10 °C",
          minus_ten_celsius: "−10 °C",
        },
      },
      fr: {
        prompt:
          "À quelle température l'eau pure gèle-t-elle à pression atmosphérique normale ?",
        choices: {
          zero_celsius: "0 °C",
          ten_celsius: "10 °C",
          minus_ten_celsius: "−10 °C",
        },
      },
      de: {
        prompt:
          "Bei welcher Temperatur gefriert reines Wasser unter normalem Luftdruck?",
        choices: {
          zero_celsius: "0 °C",
          ten_celsius: "10 °C",
          minus_ten_celsius: "−10 °C",
        },
      },
    },
  }),
  question_3: defineQuestion({
    correctAnswer: "year_1989",
    choices: ["year_1989", "year_1961", "year_1991"],
    translations: {
      en: {
        prompt: "In which year did the Berlin Wall fall?",
        choices: {
          year_1989: "1989",
          year_1961: "1961",
          year_1991: "1991",
        },
      },
      fr: {
        prompt: "En quelle année le mur de Berlin est-il tombé ?",
        choices: {
          year_1989: "1989",
          year_1961: "1961",
          year_1991: "1991",
        },
      },
      de: {
        prompt: "In welchem Jahr fiel die Berliner Mauer?",
        choices: {
          year_1989: "1989",
          year_1961: "1961",
          year_1991: "1991",
        },
      },
    },
  }),
} as const;

export interface QuizAnswers {
  readonly question_1: (typeof QUESTION_BANK.question_1.choices)[number];
  readonly question_2: (typeof QUESTION_BANK.question_2.choices)[number];
  readonly question_3: (typeof QUESTION_BANK.question_3.choices)[number];
}

interface UiTranslation {
  readonly quizMessage: string;
  readonly formTitle: string;
  readonly formDescription: string;
  readonly questionTitles: Readonly<Record<QuestionKey, string>>;
  readonly questionDescriptions: Readonly<Record<QuestionKey, string>>;
  readonly feedback: {
    readonly perfect: string;
    readonly good: string;
    readonly practice: string;
  };
  readonly declined: string;
  readonly cancelled: string;
  readonly invalidResponse: string;
  readonly formatResult: (
    score: number,
    total: number,
    comment: string,
  ) => string;
}

export const UI_TRANSLATIONS = {
  en: {
    quizMessage: "Answer all three trivia questions.",
    formTitle: "Three-question trivia challenge",
    formDescription:
      "Choose one answer for each question, then submit the form.",
    questionTitles: {
      question_1: "Question 1",
      question_2: "Question 2",
      question_3: "Question 3",
    },
    questionDescriptions: {
      question_1: QUESTION_BANK.question_1.translations.en.prompt,
      question_2: QUESTION_BANK.question_2.translations.en.prompt,
      question_3: QUESTION_BANK.question_3.translations.en.prompt,
    },
    feedback: {
      perfect: "Perfect score — excellent work!",
      good: "Great job — you know your trivia.",
      practice: "Keep practicing — the next round is yours.",
    },
    declined: "The trivia form was declined, so no score was recorded.",
    cancelled: "The trivia form was cancelled, so no score was recorded.",
    invalidResponse:
      "The submitted trivia answers were incomplete or invalid. Please try again.",
    formatResult: (score, total, comment) =>
      `Score: ${String(score)}/${String(total)}. ${comment}`,
  },
  fr: {
    quizMessage: "Répondez aux trois questions du quiz.",
    formTitle: "Quiz en trois questions",
    formDescription:
      "Choisissez une réponse pour chaque question, puis envoyez le formulaire.",
    questionTitles: {
      question_1: "Question 1",
      question_2: "Question 2",
      question_3: "Question 3",
    },
    questionDescriptions: {
      question_1: QUESTION_BANK.question_1.translations.fr.prompt,
      question_2: QUESTION_BANK.question_2.translations.fr.prompt,
      question_3: QUESTION_BANK.question_3.translations.fr.prompt,
    },
    feedback: {
      perfect: "Sans faute — excellent travail !",
      good: "Bravo — vous avez de solides connaissances.",
      practice:
        "Continuez à vous entraîner — la prochaine manche est pour vous !",
    },
    declined:
      "Le formulaire du quiz a été refusé ; aucun score n'a été enregistré.",
    cancelled:
      "Le formulaire du quiz a été annulé ; aucun score n'a été enregistré.",
    invalidResponse:
      "Les réponses envoyées sont incomplètes ou non valides. Veuillez réessayer.",
    formatResult: (score, total, comment) =>
      `Score : ${String(score)}/${String(total)}. ${comment}`,
  },
  de: {
    quizMessage: "Beantworten Sie alle drei Quizfragen.",
    formTitle: "Quiz mit drei Fragen",
    formDescription:
      "Wählen Sie für jede Frage eine Antwort aus und senden Sie das Formular ab.",
    questionTitles: {
      question_1: "Frage 1",
      question_2: "Frage 2",
      question_3: "Frage 3",
    },
    questionDescriptions: {
      question_1: QUESTION_BANK.question_1.translations.de.prompt,
      question_2: QUESTION_BANK.question_2.translations.de.prompt,
      question_3: QUESTION_BANK.question_3.translations.de.prompt,
    },
    feedback: {
      perfect: "Volle Punktzahl – ausgezeichnet!",
      good: "Gut gemacht – Sie kennen sich aus.",
      practice: "Weiterüben – die nächste Runde gehört Ihnen!",
    },
    declined:
      "Das Quizformular wurde abgelehnt; es wurde keine Punktzahl gespeichert.",
    cancelled:
      "Das Quizformular wurde abgebrochen; es wurde keine Punktzahl gespeichert.",
    invalidResponse:
      "Die übermittelten Antworten sind unvollständig oder ungültig. Bitte versuchen Sie es erneut.",
    formatResult: (score, total, comment) =>
      `Punktzahl: ${String(score)}/${String(total)}. ${comment}`,
  },
} satisfies Readonly<Record<Language, UiTranslation>>;

export function scoreQuiz(answers: QuizAnswers): number {
  return (
    Number(answers.question_1 === QUESTION_BANK.question_1.correctAnswer) +
    Number(answers.question_2 === QUESTION_BANK.question_2.correctAnswer) +
    Number(answers.question_3 === QUESTION_BANK.question_3.correctAnswer)
  );
}

export function feedbackForScore(language: Language, score: number): string {
  const feedback = UI_TRANSLATIONS[language].feedback;

  if (score === QUIZ_QUESTION_KEYS.length) {
    return feedback.perfect;
  }

  if (score === QUIZ_QUESTION_KEYS.length - 1) {
    return feedback.good;
  }

  return feedback.practice;
}
