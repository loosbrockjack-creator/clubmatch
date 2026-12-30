import { MatchQuiz } from "@/components/match-quiz";
import { aiEnabled } from "@/lib/ai";

/**
 * The resume upload and the semester goal step only render when the server has
 * an Anthropic key. Without one the quiz is the plain multiple-choice steps.
 */
export default function MatchPage() {
  return <MatchQuiz ai={aiEnabled()} />;
}
