import { describe, expect, it } from "vitest";

import {
  feedbackForScore,
  QUESTION_BANK,
  QUIZ_QUESTION_KEYS,
  scoreQuiz,
  SUPPORTED_LANGUAGES,
} from "../src/trivia.js";

describe("trivia content", () => {
  it("keeps the same answer tokens in every language", () => {
    expect(Object.keys(QUESTION_BANK)).toEqual(QUIZ_QUESTION_KEYS);

    for (const question of Object.values(QUESTION_BANK)) {
      for (const language of SUPPORTED_LANGUAGES) {
        expect(Object.keys(question.translations[language].choices)).toEqual(
          question.choices,
        );
      }
    }
  });

  it("scores perfect, partial, and zero-answer submissions", () => {
    expect(
      scoreQuiz({
        question_1: "canberra",
        question_2: "zero_celsius",
        question_3: "year_1989",
      }),
    ).toBe(3);

    expect(
      scoreQuiz({
        question_1: "canberra",
        question_2: "ten_celsius",
        question_3: "year_1989",
      }),
    ).toBe(2);

    expect(
      scoreQuiz({
        question_1: "sydney",
        question_2: "ten_celsius",
        question_3: "year_1991",
      }),
    ).toBe(0);
  });

  it("localizes all feedback tiers", () => {
    for (const language of SUPPORTED_LANGUAGES) {
      expect(feedbackForScore(language, 3)).not.toBe(
        feedbackForScore(language, 2),
      );
      expect(feedbackForScore(language, 2)).not.toBe(
        feedbackForScore(language, 0),
      );
    }
  });
});
