import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INTERVENTION_KINDS,
  classifyAssistantText,
  classifyHumanTurn,
  matchedSentence,
} from "../src/interventions.mjs";

const SELF_CORRECTION = INTERVENTION_KINDS.SELF_CORRECTION;

test("a correction opening a turn is a self-correction", () => {
  assert.equal(classifyAssistantText("Correction: no rewrite happened."), SELF_CORRECTION);
  assert.equal(classifyAssistantText("Important correction — #40040 is still open."), SELF_CORRECTION);
  assert.equal(classifyAssistantText("I also owe you a correction: the gate was never on."), SELF_CORRECTION);
});

test("an edit described as a correction is not a retraction", () => {
  assert.equal(classifyAssistantText("Tracker correction — inline on the stale claim."), null);
});

test("a retraction stated as a condition is not one yet", () => {
  const conditional =
    "If it is still red after the rerun, I was wrong about the cause and the pool is fine.";
  assert.equal(classifyAssistantText(conditional), null);
});

test("a rollback named as a measurement is not a human correction", () => {
  assert.equal(classifyHumanTurn("Rollback duration = f(pod count), so chart it that way."), null);
  assert.equal(classifyHumanTurn("if no, why does the job still enqueue?"), null);
});

test("an imperative rollback is still a correction", () => {
  assert.equal(classifyHumanTurn("revert that commit"), INTERVENTION_KINDS.CORRECTION);
  assert.equal(
    classifyHumanTurn("That landed badly. Now roll back the deploy."),
    INTERVENTION_KINDS.CORRECTION,
  );
});

test("a correction mentioned deep in a report is not one", () => {
  const report =
    "Deployed to staging and health is OK. The branch's canonical KV is bound, migrations ran, " +
    "and the dashboard is live. One open thread from review is the 422 correction: unresolved.";
  assert.equal(classifyAssistantText(report), null);
});

test("a hyphenated compound is not a correction marker", () => {
  assert.equal(classifyAssistantText("Accept the three proposed correction-based rules."), null);
});

test("retraction phrases count anywhere in the turn", () => {
  const buried = `${"filler sentence. ".repeat(20)}I was wrong about the pool.`;
  assert.equal(classifyAssistantText(buried), SELF_CORRECTION);
});

test("non-corrections and empty input classify as null", () => {
  assert.equal(classifyAssistantText("Tests pass, 394 green."), null);
  assert.equal(classifyAssistantText(""), null);
  assert.equal(classifyAssistantText(null), null);
});

test("the quote is the sentence carrying the correction", () => {
  const text = "Correction: the gate is off. Everything else in the summary holds.";
  assert.equal(matchedSentence(text), "Correction: the gate is off.");
});

test("romp recap blocks are not human turns", () => {
  const recap = "<blocked-goals 22792cd2> 1. Offered to squash the two cancelling commits";
  assert.equal(classifyHumanTurn(recap), null);
  assert.equal(classifyHumanTurn("<open-goals 22792cd2> no, that's wrong"), null);
});

test("a real interrupt still classifies", () => {
  assert.equal(classifyHumanTurn("[Request interrupted by user]"), INTERVENTION_KINDS.INTERRUPT);
});

test("an interrupt delivered as a block array still classifies", () => {
  const blocks = [{ type: "text", text: "[Request interrupted by user]" }];
  assert.equal(classifyHumanTurn(blocks), INTERVENTION_KINDS.INTERRUPT);
});

test("a correction delivered as a block array still classifies", () => {
  const blocks = [{ type: "text", text: "no, that's wrong — revert it" }];
  assert.equal(classifyHumanTurn(blocks), INTERVENTION_KINDS.CORRECTION);
});

test("a short reply questioning the agent's naming is a correction", () => {
  const turn = "why is it called this? we are simply doing rerouting. no account is blocked.";
  assert.equal(classifyHumanTurn(turn), INTERVENTION_KINDS.CORRECTION);
  const afterPreamble =
    "ok i read through the handler, the enum, the migration and the notice copy you added. " +
    turn;
  assert.equal(classifyHumanTurn(afterPreamble), INTERVENTION_KINDS.CORRECTION);
});

test("disagreement opening a numbered reply is a correction", () => {
  assert.equal(classifyHumanTurn("1. i dont really agree"), INTERVENTION_KINDS.CORRECTION);
  assert.equal(
    classifyHumanTurn("2. sounds good\n3. i don't agree, keep the old name"),
    INTERVENTION_KINDS.CORRECTION,
  );
  assert.equal(classifyHumanTurn("thats not how the queue drains"), INTERVENTION_KINDS.CORRECTION);
  assert.equal(classifyHumanTurn("what do you mean by stale?"), INTERVENTION_KINDS.CORRECTION);
});

test("a challenge phrase inside a long brief is not a correction", () => {
  const brief =
    "New task. Add a naming section to the guide. ".repeat(10) +
    "Readers keep asking why is it called a shard when it is really a partition.";
  assert.equal(classifyHumanTurn(brief), null);
});

test("an earlier measurement the agent retracts is a self-correction", () => {
  const text =
    "`rg` skips hidden dirs by default, and .claude is hidden, so my earlier 'zero' " +
    "measurements were wrong.";
  assert.equal(classifyAssistantText(text), SELF_CORRECTION);
  assert.equal(matchedSentence(text), text);
  assert.equal(classifyAssistantText("My earlier count of open PRs was wrong."), SELF_CORRECTION);
});

test("a retraction phrase the agent is quoting is not a retraction", () => {
  const quoting =
    'Detector false positives beyond the fixtures: "Tracker correction —" and ' +
    '"If it\'s still red ... I was wrong about the cause".';
  assert.equal(classifyAssistantText(quoting), null);
  assert.equal(classifyAssistantText("The pattern `\\bi was wrong\\b` fires anywhere."), null);
  assert.equal(
    classifyAssistantText("It matched 'If it's still red, I was wrong about the cause' again."),
    null,
  );
  assert.equal(classifyAssistantText('"Correction: the gate is off" is the quote it stored.'), null);
});

test("apostrophes around a real retraction do not hide it", () => {
  assert.equal(
    classifyAssistantText("I don't know why, but I was wrong about the pool — it's fine."),
    SELF_CORRECTION,
  );
});

const CORRECTION = INTERVENTION_KINDS.CORRECTION;

test("a reply under a quoted part of the conversation is classified on its own text", () => {
  const pushback =
    "Replying to this part of the conversation:\n> 59464\n\n" +
    "No, this whole stack has a lot of issues. I don't want to merge the whole stack at the same time.";
  assert.equal(classifyHumanTurn(pushback), CORRECTION);
  const challenge =
    "Replying to this part of the conversation:\n> #51252 bug: a clip with an empty roots list is treated as an original.\n\n" +
    "why is this a bug? is it not original? add the things you want to add as follow up PR in this stack";
  assert.equal(classifyHumanTurn(challenge), CORRECTION);
});

test("a reply that repeats the quote unquoted is judged on what follows the repeat", () => {
  // The quote opens with "Wait", a correction marker, so judging the repeat would misfire.
  const quote = "Wait for CI on #59464 before merging the stack?";
  const reply = (body) => `Replying to this part of the conversation:\n> ${quote}\n\n${quote}\n${body}`;
  assert.equal(classifyHumanTurn(reply("yes, merge after CI goes green.")), null);
  assert.equal(classifyHumanTurn(reply("No, that's not what I asked. Merge them one at a time.")), CORRECTION);
});

test("a repeated quote of several paragraphs is stripped though its line breaks differ", () => {
  const turn =
    "Replying to this part of the conversation:\n> Wait for CI on #59464 before merging.\n> \n> Then rebase the rest of the stack.\n\n" +
    "Wait for CI on #59464 before merging.\nThen rebase the rest of the stack.\n\nyes, sounds good.";
  assert.equal(classifyHumanTurn(turn), null);
});

test("status and debugging questions are not challenges", () => {
  for (const turn of [
    "The scaffolder rework (#50679) is still not started.\ngo ahead",
    "is CI still not green on #123?",
    "why does it fail? here is the log from the runner",
    "why is it flaky?",
    "there is not enough disk on the runner, bump the volume",
  ]) {
    assert.equal(classifyHumanTurn(turn), null, turn);
  }
  assert.equal(classifyHumanTurn("Why does that need me? You can merge yourself."), CORRECTION);
  assert.equal(classifyHumanTurn("milestones still not fully matching."), CORRECTION);
});

test("a reply carrying no new text is not an intervention", () => {
  assert.equal(classifyHumanTurn("Replying to this part of the conversation:\n> 62053\n"), null);
});

test("short feedback on quality or a challenge to a label is a correction", () => {
  assert.equal(
    classifyHumanTurn("the doc is still too long and too detailed. and not enough high level/architechtural structure"),
    CORRECTION,
  );
  assert.equal(classifyHumanTurn("there is no meaning to keep so many docs for suno pass."), CORRECTION);
  assert.equal(classifyHumanTurn("why is this a bug? is it not original?"), CORRECTION);
});

test("the same feedback words deep in a long brief are not a correction", () => {
  const brief = `${"Context for the next task. ".repeat(20)}Keep each section short; a doc that is too long gets skipped.`;
  assert.equal(classifyHumanTurn(brief), null);
});

test("an announced correction to the agent's own earlier answer is a self-correction", () => {
  assert.equal(classifyAssistantText("**Correction to my last answer:** Quill serves no pushes for people."), SELF_CORRECTION);
  assert.equal(classifyAssistantText("**Correction to the overview doc:** I changed the propagation line."), SELF_CORRECTION);
  assert.equal(classifyAssistantText("I applied the reviewer's correction to the doc: the line now says weekly."), null);
  assert.equal(classifyAssistantText("Thanks for the correction to my plan; I updated step 3."), null);
  assert.equal(classifyAssistantText("Chris's correction to the schema: owner_id is nullable."), null);
});

test("scope, detail and clarify pushback from the 11-16 harvest is a correction", () => {
  for (const turn of [
    "Keep any existing bypass for admins. also the plan is written with too much details. i have no context on the rendering code. for some warnings and who does what/open questions section, i do not really understand what does cache tier mean, if the queue wiring is done, and why the open questions matters",
    "4821 is on report exports. that is something on the to-do list but totally not in-scope for this session",
    "I don't think you need that at all. The retention job is not our stuff to worry about. And also you should be able to find the queue policy in the queue definition for the infra package. If you can't find it, treat us using the provider default.",
    "[Image #5] what does these Rx mean? rate limiting is already behind the middleware right? are you saying at some routes it is called separatlty without it?",
    "list of user IDs: we already have a way to do this, the account tags. anyone with a tag gets exports off by default on all their projects, past and future, shared or not, with no backfill \n\nno backfill? what does it mean?",
    "then i think it's fine it's not a leak",
    "no feature flag needed. no partner content now",
    "are you sure this is the whole PR? i dont see test cases or code changes where this is default off for them. where can i see relevant code",
    "https://tracker.example.com/issue/PROJ-123/export-toggle-is-missing-for-older-items\nhttps://chat.example.com/archives/C0000000/p1700000000000000 \nwe have default values right? why are we seeing this issue? you said it's only gonna be for a few unfound records.",
    "you yourself suggested 30days. how long does 30 days take? does it impact prod traffic",
    "not even mobile or web calls it?",
  ]) {
    assert.equal(classifyHumanTurn(turn), CORRECTION, turn);
  }
});

test("a pushback opening a turn too long for the anywhere check is a correction", () => {
  const turn =
    "design your API carefully. The editor is not launched yet. The feature gate is not that important. " +
    "You can skip the static flag, that's not a big issue. But design your API schema carefully. Um although " +
    "now we only require those three attributes, but likely in the future there will be other attributes " +
    "that's required as well. That's a potential. Um I want to keep it more expendable or maybe it's better " +
    "to keep individuals. I'm not sure about that part. And which options do I have and what are the trade offs?";
  assert.ok(turn.length > 400);
  assert.equal(classifyHumanTurn(turn), CORRECTION);
});

test("pasted content does not count toward the turn or hide the reply typed under it", () => {
  const paste = (text) => `<pasted_content id="d398">\n\n${text}\n</pasted_content id="d398">\n\n`;
  const turn =
    paste(
      "Sneaking files into editor exports through plugin settings. The export check only looks\n" +
        "at files on the canvas. The export worker also pulls in files referenced inside plugin\n" +
        "settings. So any file, including private or blocked ones, can end up in an export you then\n" +
        "download. Fix exists in PR #1234, still unmerged.",
    ) +
    " not clear to me what thru plugin exports means. 2. \n\n" +
    paste(
      "Editor export skips the download credit. Export any public item in the editor, and the\n" +
        "output counts as your own editor export. Your own editor exports download free. So exporting\n" +
        "is a free way around the download unlock.",
    ) +
    " i would not call it a hole and instead i would write it down as something for product to confirm.";
  assert.ok(turn.length > 400);
  assert.equal(classifyHumanTurn(turn), CORRECTION);
  assert.equal(classifyHumanTurn(paste("Stop the deploy. That's wrong. Why did you do this?")), null);
});

test("asking why a file exists is a question, not a redirect", () => {
  assert.equal(
    classifyHumanTurn(
      "server/app/media/migrations/0046_creator_label_partner_program.py why is this needed,",
    ),
    null,
  );
});

test("the new pushback phrases do not fire on plans, approvals or third-party confusion", () => {
  for (const turn of [
    "looks good, no changes needed. merge it",
    "technically if no human involvement needed it should be resolved by agents",
    "what does this error mean? here is the log from the runner",
    "This was not clear to me in the slack conversations on their launch date, so it makes sense to ask.",
    "is this in scope for the next milestone or the one after?",
  ]) {
    assert.equal(classifyHumanTurn(turn), null, turn);
  }
});
