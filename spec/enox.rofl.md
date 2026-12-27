---
world: enox_spec
books: main
default: main
---

# Enox — спецификация

> Что такое Enox и что обязан делать узел Enox. Документ исполняемый: каждое
> требование — факт, у каждого требования есть источник, и правила ниже
> выводят, какие требования ещё не проверены машиной и какие ещё не
> доспецифицированы. Цикл работы — как в ноутбуке: пишем требование, смотрим,
> что в нём неясно, доспецифицируем, привязываем тест или машинную проверку.
>
> Загрузить и спросить: `npm run repl -- spec/enox.rofl.md` из репозитория rofl,
> затем `? R is unchecked`, `? R is underspecified`, `whynot R is ready`.

## Словарь

Declared as facts:

- <a id="requirement"></a>A requirement R is about an area A
- <a id="obliges"></a>A requirement R binds as a force F
- <a id="says"></a>A requirement R says a text T
- <a id="source"></a>A requirement R is stated in a document D
- <a id="open"></a>A requirement R leaves open a question Q
- <a id="guards"></a>A check C guards a requirement R
- <a id="lives"></a>A check C lives in a file P
- <a id="planned"></a>A requirement R is to be checked by a text T
- <a id="kind"></a>A requirement R is of a kind K
- <a id="queued"></a>A requirement R is queued at a rank N
- <a id="accepted"></a>A requirement R is accepted at a revision V
- <a id="rejected"></a>A requirement R is rejected at a revision V
- <a id="resists"></a>A requirement R resists an adversary A

> Вид требования, закрытый список: `feature` — что можно делать; `model` — что
> такое данные; `security` — защита от враждебной стороны; `reliability` —
> переживает сбои; `constraint` — форма и минимализм; `gate` — проверка самого
> процесса. Каждое требование ровно одного вида.
>
> Сила требования: `must` — обязательно, `must_not` — запрещено, `should` —
> желательно. Проверка — это тест, гейт или скрипт, чьё падение означает,
> что требование нарушено.

## Что такое Enox

> Enox — федеративный протокол переноса проверяемого знания между
> независимыми хранилищами. Единица данных — отношение (ребро) между
> сущностями, а не документ. У каждого утверждения есть автор, уверенность и
> перспектива. Узел — участник федерации: сервер, статическое дерево файлов
> или клиент.

### Модель данных

Требования раздела:

- `r_relation_primary` is about `data_model`.
- `r_relation_primary` binds as `must`.
- `r_relation_primary` says "the primary unit of data is a directed typed relation between two entities, not a document".
- `r_relation_primary` is stated in "PROTOCOL.md#1.0".
- `r_relation_primary` is to be checked by "a batch line that is not a relation between two entities is refused".
- `r_relation_primary` is to be checked by "a name made only of invisible or text-direction characters is refused, the same way by the client and the node".
- `r_asserted_by` is about `data_model`.
- `r_asserted_by` binds as `must`.
- `r_asserted_by` is to be checked by "every admitted fact reads back asserted by the identity that signed its batch, whatever the batch claims".
- `r_asserted_by` says "every assertion carries asserted_by; an assertion without it is rejected".
- `r_asserted_by` is stated in "PROTOCOL.md#1.2".
- `r_fact_id_derived` is about `data_model`.
- `r_fact_id_derived` binds as `must`.
- `r_fact_id_derived` says "fact_id is SHA256 of source, relation and target; it is derived, never primary, and never travels without its assertion".
- `r_fact_id_derived` is stated in "PROTOCOL.md#1.2".
- `r_fact_id_derived` is to be checked by "fact_id equals SHA-256 of the RFC 8785 serialisation of [source, relation, target] for a fixed vector".
- `r_confidence` is about `data_model`.
- `r_confidence` binds as `must`.
- `r_confidence` says "every relation carries a confidence between 0 and 1".
- `r_confidence` says "a control fact (grant, delegate, export, rule, trust in rules, follow) acts only while its identity's current assertion of it has confidence above 0; re-asserting it at 0 retires it, and that is how access, delegation and rules are withdrawn".
- `r_confidence` is to be checked by "each control fact retired at confidence 0 stops acting: a retired grant reads nothing, a retired delegation vouches for nobody and stops its agent, a retired rule derives nothing, a retired export publishes nothing".
- `r_confidence` is stated in "README.md#verification".
- `r_confidence` says "confidence belongs to one identity's assertion; a later assertion of the same fact by the same identity replaces the earlier one in the order of the log; combining confidence across identities is a perspective rule, not a property of the store".
- `r_confidence` is to be checked by "re-asserting a fact with a new confidence leaves exactly one confidence for that identity, the latest".
- `r_perspective` is about `data_model`.
- `r_perspective` binds as `must`.
- `r_perspective` says "every relation is asserted under a named perspective; queries can filter by perspective".
- `r_perspective` is stated in "PROTOCOL.md#3".
- `r_perspective` is to be checked by "a question restricted to one perspective sees only the facts asserted under it".

### Сохранность данных

> Раздел появился после 2026-09-18: узел молча стёр хранилище эмбеддингов,
> потому что не смог его прочитать, и ушёл в OOM-цикл на месяц.

Требования раздела:

- `r_no_silent_reset` is about `durability`.
- `r_no_silent_reset` binds as `must_not`.
- `r_no_silent_reset` says "a store that cannot be read is never replaced by an empty one; the node refuses to start or quarantines the file and reports it".
- `r_no_silent_reset` is stated in "incident 2026-09-18".
- `r_no_silent_reset` is to be checked by "a committed log file that cannot be read stops the node instead of an empty start".
- `r_engine_crash_recovery` is about `durability`.
- `r_engine_crash_recovery` binds as `must`.
- `r_engine_crash_recovery` says "when the engine process dies the node loses no admitted batch, refuses the batch in flight as a whole, rebuilds the engine from the log and answers again".
- `r_engine_crash_recovery` is stated in "import of the real Enox snapshot 2026-09-27: rofl-serve panicked twice at store.rs under fork-per-batch load".
- `r_engine_crash_recovery` is to be checked by "killing the engine during an admission leaves the log consistent, refuses that batch, and the node answers after it rebuilds".
- `r_engine_crash_recovery` is to be checked by "killing the engine during an ask never yields a plain answer: the asker gets an error or unknown, and the next ask is answered".
- `r_atomic_write` is about `durability`.
- `r_atomic_write` binds as `must`.
- `r_atomic_write` is to be checked by "a node killed at each write step reopens with the whole batch or none of it".
- `r_atomic_write` is to be checked by "a backup killed between any two of its steps leaves a readable backup at the latest path".
- `r_atomic_write` says "a process killed during any write leaves the previous consistent version readable".
- `r_atomic_write` is stated in "incident 2026-09-18".
- `r_backup` is about `durability`.
- `r_backup` binds as `must`.
- `r_backup` says "the primary data of a node is backed up outside the host it runs on".
- `r_backup` is stated in "owner 2026-09-26".
- `r_backup` says "a backup is a copy of the log up to a committed receipt, verified by rebuilding a node from it; the node takes one on a schedule to a target outside its host, and at most one schedule period of writes can be lost".
- `r_backup` is to be checked by "a node rebuilt from its latest backup answers every question the same as the node up to that backup".
- `r_backup` says "a backup becomes the latest only after every file and directory it holds is on disk, so a power loss never leaves the latest path naming a torn copy".
- `r_backup` is to be checked by "a backup syncs every file and directory it holds before it becomes the latest".
- `r_derived_rebuildable` is about `durability`.
- `r_derived_rebuildable` binds as `must`.
- `r_derived_rebuildable` says "derived data such as embeddings can be rebuilt from primary data alone, and losing it never loses knowledge".
- `r_derived_rebuildable` is stated in "incident 2026-09-18".
- `r_derived_rebuildable` is to be checked by "a meaning search returns a fact after the embedder answers its intent, and the core answers the same with the embedder absent".

### Ресурсы и доступность

Требования раздела:

- `r_bounded_memory` is about `operations`.
- `r_bounded_memory` binds as `must`.
- `r_bounded_memory` says "a node runs within a declared memory budget and never grows past it under idle load".
- `r_bounded_memory` is stated in "incident 2026-09-18".
- `r_bounded_memory` is to be checked by "a node holding 200000 facts stays under 1.5 GB of resident memory while idle".
- `r_session_eviction` is about `operations`.
- `r_session_eviction` binds as `must`.
- `r_session_eviction` says "an MCP session that stays idle is closed and its memory released".
- `r_session_eviction` is stated in "incident 2026-09-18".
- `r_session_eviction` is to be checked by "the MCP endpoint issues no session id and keeps no state per client".
- `r_batch_write` is about `operations`.
- `r_batch_write` binds as `should`.
- `r_batch_write` says "a batch of 2000 facts is admitted within one second while the node already holds 200000 facts".
- `r_batch_write` is stated in "owner 2026-09-26".
- `r_batch_write` is to be checked by "a batch of 2000 facts is admitted within one second with 200000 facts held".
- `r_uri_prefix_stable` is about `identity`.
- `r_uri_prefix_stable` binds as `must_not`.
- `r_uri_prefix_stable` says "the URI prefix of a node never changes silently, including across upgrades that change defaults".
- `r_uri_prefix_stable` is stated in "audit 2026-09-26".
- `r_uri_prefix_stable` is to be checked by "a node whose imported ids sit under another URI prefix says so at startup".

### Перенос знания

Требования раздела:

- `r_substrate_independent` is about `transfer`.
- `r_substrate_independent` binds as `must`.
- `r_substrate_independent` says "a share is a JSONL slice plus a manifest; consuming it needs a parser, not a migration".
- `r_substrate_independent` is stated in "PROTOCOL.md#1.2".
- `r_substrate_independent` is to be checked by "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one".
- `r_verify_without_author` is about `transfer`.
- `r_verify_without_author` binds as `must`.
- `r_verify_without_author` says "a recipient recomputes the content digest of a share and confirms it holds the same version, without the author".
- `r_verify_without_author` is stated in "PROTOCOL.md#6.3".
- `r_verify_without_author` is to be checked by "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one".
- `r_revocation_receipt` is about `transfer`.
- `r_revocation_receipt` binds as `must`.
- `r_revocation_receipt` is to be checked by "a revoked grant answers 410 on the next read, while facts read before the revocation still verify against their batch digest".
- `r_revocation_receipt` says "revoking a share stops future reads with status 410; what was already read stays attested by its digest".
- `r_revocation_receipt` is stated in "PROTOCOL.md#1.2".
- `r_migrate_roflenox` is about `transfer`.
- `r_migrate_roflenox` binds as `must`.
- `r_migrate_roflenox` says "a node written before the rename to FKTS (signature contexts roflenox-*-v1, relations roflenox:*) is copied into a fresh FKTS data directory with every batch signed again by the key that signed it; the old directory is only read".
- `r_migrate_roflenox` is stated in "owner 2026-11-17".
- `r_migrate_roflenox` is to be checked by "an old node migrates into a fresh FKTS node: every batch signed again, the same facts under the new names, sessions renamed with their grants, the old directory untouched".
- `r_migrate_roflenox` is to be checked by "a migration that meets a batch it cannot sign again writes nothing".

### Доступ

Требования раздела:


### Возможности гибрида (решения 2026-09-26)

> Одни примитивы на все масштабы: идентичность (имя, за которым ключ),
> подписанный батч в журнале, книга, правило в книге, намерение, адресованное
> идентичности, грант. Один агент на ноутбуке, федерация узлов и рой агентов
> поверх федерации отличаются только тем, сколько идентичностей и узлов
> участвует, — не набором механизмов.

Требования раздела:

- `r_ask_explain` is about `hybrid`.
- `r_ask_explain` binds as `must`.
- `r_ask_explain` says "anyone reads a node by asking a question and gets rows; for any answer why names the facts and rules it stands on and whynot names the missing premise, within what the asker may see".
- `r_ask_explain` is stated in "owner 2026-09-26: ask, why and whynot are first-class".
- `r_ask_explain` is to be checked by "why names the facts and the rule an answer stands on, and whynot names the missing premise".
- `r_user_rules` is about `hybrid`.
- `r_user_rules` binds as `must`.
- `r_user_rules` says "an identity publishes rules as ordinary signed content into its own book; the engine runs them over that book and over books it is granted; a rule never concludes into another identity's book".
- `r_user_rules` is stated in "owner 2026-09-26: a hybrid where rofl programs do something".
- `r_user_rules` is to be checked by "a rule published by alice derives facts in her book from bob's granted facts, and cannot conclude into bob's book".
- `r_foreign_rules_opt_in` is about `hybrid`.
- `r_foreign_rules_opt_in` binds as `must`.
- `r_foreign_rules_opt_in` says "a node runs the rules of another identity only if its operator trusts that identity for rules, whether the rules came by mirror or were posted to the node by their author; a book brings its facts, never its code, by default".
- `r_foreign_rules_opt_in` is stated in "verification 2026-09-26: mirroring a feed loaded its author's rules into the reader's engine".
- `r_foreign_rules_opt_in` is to be checked by "a mirrored rule does not run until the reader trusts its author for rules, and then it does".
- `r_rule_budget` is about `hybrid`.
- `r_rule_budget` binds as `must`.
- `r_rule_budget` says "each author's rules run under that author's own derivation budget; an exhausted budget makes the affected answers unknown with the reason, never a silently truncated answer, and never slows another author's admissions".
- `r_rule_budget` is stated in "verification 2026-09-26: an unbounded rule returned exactly 500000 rows as a normal answer and held the admission queue for seconds".
- `r_rule_budget` is to be checked by "an unbounded rule yields unknown with its budget named, and another identity's batch is admitted meanwhile without delay".
- `r_answer_limits` is about `operations`.
- `r_answer_limits` binds as `must`.
- `r_answer_limits` says "an answer carries at most a stated number of rows and says when it was cut, with a way to fetch the rest".
- `r_answer_limits` is stated in "verification 2026-09-26: a 500000-row answer came back in one response with no mark".
- `r_answer_limits` is to be checked by "an answer longer than the limit is marked cut and the rest is fetched page by page to the same total".
- `r_intent_loop` is about `hybrid`.
- `r_intent_loop` binds as `must`.
- `r_intent_loop` says "a rule derives an intent addressed to an identity; that identity's executor reads its intents like any reader, does the work outside the node, and publishes the result as a signed batch citing the intent, so why crosses from the result back to the rule that asked".
- `r_intent_loop` is stated in "owner 2026-09-26; ROFL runtime ingest, scheduler and admission".
- `r_intent_loop` is to be checked by "an intent derived by a rule is answered by an executor and why of the result reaches the rule".
- `r_agents_as_identities` is about `hybrid`.
- `r_agents_as_identities` binds as `must`.
- `r_agents_as_identities` says "an agent is an identity whose key is delegated by a parent identity until an expiry; agents of a swarm write only to their own books and see each other through grants; the node needs nothing agent-specific".
- `r_agents_as_identities` is stated in "owner 2026-09-26: swarms of agents over a federation on the same primitives".
- `r_agents_as_identities` is to be checked by "a delegated agent key publishes until its expiry and is refused after it".
- `r_agents_as_identities` is to be checked by "a sub-agent is refused as soon as any identity above it in the delegation chain is".
- `r_follow` is about `hybrid`.
- `r_follow` binds as `must`.
- `r_follow` says "a node follows another identity's feed and keeps its mirror current, live or static, with the same checks as a single pull".
- `r_follow` is stated in "owner 2026-09-26: federation".
- `r_follow` is to be checked by "a follower converges to the publisher's head after new batches without a manual pull".
- `r_local_stdio` is about `hybrid`.
- `r_local_stdio` binds as `must`.
- `r_local_stdio` says "a single agent on one machine uses a node over stdio MCP with no server, no network and no account; serving the same data directory over HTTP later changes nothing in the data".
- `r_local_stdio` is stated in "owner 2026-09-26: from one local Claude Code upward".
- `r_local_stdio` is to be checked by "the same data directory answers the same over stdio and over HTTP".
- `r_semantic_search` is about `hybrid`.
- `r_semantic_search` binds as `should`.
- `r_semantic_search` says "search by meaning is an executor that embeds facts into its own book; the core answers without it and a lost index is rebuilt from the log".
- `r_semantic_search` is stated in "Enox today; incident 2026-09-18".
- `r_semantic_search` is to be checked by "a meaning search returns a fact after the embedder answers its intent, and the core answers the same with the embedder absent".
- `r_semantic_search` is to be checked by "a meaning search finds a fact that shares none of the query's words".
- `r_semantic_search` is to be checked by "a search the operator asks is never published by a wildcard export".
- `r_uc_observability` is about `hybrid`.
- `r_uc_observability` binds as `must`.
- `r_uc_observability` says "hosts publish facts about themselves as feeds; a reader derives fleet invariants with rules and explains each finding; a silent feed gives unknown, never all-clear".
- `r_uc_observability` is stated in "owner 2026-09-26: the first use case".
- `r_uc_observability` is to be checked by "rules over host feeds rediscover the four host findings of 2026-09-26 and explain each with why".
- `r_uc_observability` is to be checked by "a fleet rule written once covers every followed host, including a host followed after the rule was written".
- `r_uc_observability` is to be checked by "a followed feed that no rule reads is reported as unknown, never as all-clear".
- `r_uc_observability` is to be checked by "a follow retired with confidence 0 stops every rule ranging over that host's book".
- `r_import` is about `hybrid`.
- `r_import` binds as `must`.
- `r_import` says "an existing Enox node's graph, with entities, assertions, confidence, perspective and provenance, is imported into the log as signed batches of the importing identity, each original author kept as a fact about the fact; the import is repeatable and gives the same log for the same input".
- `r_import` is stated in "owner 2026-09-26: fix Enox in the right direction at once".
- `r_import` is to be checked by "importing an Enox snapshot twice gives the same log head and every imported assertion answers by ask with its original author".
- `r_enox_compat` is about `hybrid`.
- `r_enox_compat` binds as `must`.
- `r_enox_compat` says "an Enox write's asserted_by label is kept as claimed_by, shown beside the signer and marked as a claim; it never replaces the signer as asserted_by".
- `r_enox_compat` is to be checked by "an agent label given to an Enox write reads back as claimed_by next to the signing identity, and a forged label changes nothing but claimed_by".
- `r_enox_compat` says "claimed_by is untrusted text: it is refused at write when longer than 128 characters or when it holds a control character, and every text view shows it as a quoted, escaped string, so a label can never read as a signer, a line or a fact".
- `r_enox_compat` is to be checked by "a claimed label holding brackets, a newline or 5000 characters can neither forge a signer nor add a line to a text view".
- `r_enox_compat` says "the MCP tools that current Enox clients call, such as remember, recall, semantic_search, add_assertion, batch_assertions, query_graph, explore and graph_stats, are rows of the operation table mapped onto ask, assert and executors, so a client moves by changing its URL".
- `r_enox_compat` is stated in "owner 2026-09-26; the twenty tools of the Enox MCP server in use".
- `r_enox_compat` is to be checked by "the tool calls an Enox client made on 2026-09-26 run unchanged against a node and get answers of the same shape".
- `r_enox_compat` is to be checked by "an Enox read right after a write answers within one second with 200000 facts held".
- `r_minimal_parts` is about `architecture`.
- `r_minimal_parts` binds as `must`.
- `r_minimal_parts` says "a node is one process with one log, one engine, one wire format which is the signed batch, and one proof of who which is an identity signature; the one declared exception is an operator bearer token that acts only as the node's own identity, for MCP clients that cannot sign requests; its transports are stdio and HTTP; every use from one local agent to a federated swarm composes these and nothing else".
- `r_minimal_parts` is stated in "owner 2026-09-26: as few moving parts as possible".
- `r_minimal_parts` is to be checked by "a census of the source finds no second store, queue, wire format or proof of who".
- `r_interface_parity` is about `architecture`.
- `r_interface_parity` binds as `must`.
- `r_interface_parity` says "every operation is declared once, with its input schema, its access rule and its handler, and the MCP tools, the CLI commands and the HTTP routes are generated from that one table; an operation that must stay on the local machine says so with a reason and is absent from HTTP".
- `r_interface_parity` is stated in "owner 2026-09-26: parity of MCP, CLI and API from one source".
- `r_interface_parity` is to be checked by "every operation in the table is reachable with the same name and schema over MCP, CLI and HTTP, and nothing outside the table is".
- `r_typed` is about `spec`.
- `r_typed` binds as `must`.
- `r_no_orphan_tests` is about `spec`.
- `r_no_orphan_tests` binds as `must`.
- `r_no_orphan_tests` says "every test case in the repository guards at least one requirement; test names are static strings; the list of test cases is read by a deterministic scanner and compared with the test runner's own list, so a test the scanner cannot see fails the gate instead of passing unseen".
- `r_no_orphan_tests` is stated in "owner 2026-09-27: a scanner lists every test case, and no test case is unlinked".
- `r_no_orphan_tests` says "the scanner and the runner compare top-level test names; a subtest (t.test) may carry a dynamic name, so a loop of cases is one static top-level test with subtests; the scan covers fkts/test, fkts/executors/*/test and spec/check.test.mjs; the implementer owns spec/check.mjs and spec/check.test.mjs for this".
- `r_no_orphan_tests` is to be checked by "a test that guards no requirement fails the spec gate, and linking it passes".
- `r_no_orphan_tests` is to be checked by "a test the scanner cannot read, or one the runner lists and the scanner does not, fails the spec gate".
- `r_no_orphan_tests` is to be checked by "an accepted requirement whose checks guard no existing test fails the spec gate".
- `r_no_orphan_tests` says "a test counts as linked through a guards fact and its lives-in file; the one exception is work in review: a test named by a planned check of a requirement not yet accepted counts as linked until that requirement is accepted, after which it needs its own guards line; and every planned check of an accepted requirement must itself be guarded by an existing test, not just one of them".
- `r_no_orphan_tests` is to be checked by "a test that matches a planned check of an accepted requirement but has no guards line is an orphan, and an accepted requirement with one unguarded planned check fails the spec gate".
- `r_no_orphan_tests` says "whole-suite nested runs belong to the hermetic5 gate, not to npm test, so npm test does not run the suite twice under its own time limit".
- `r_single_writer` is about `storage`.
- `r_single_writer` binds as `must`.
- `r_single_writer` says "one process at a time owns a data directory: serve, stdio and every local operation that signs take an exclusive lock on it, and a second process refuses to start, naming the holder, before it reads or writes anything; so a node can never sign two successors of its own head by accident".
- `r_single_writer` is stated in "found 2026-09-27 while verifying the quickstart: stdio and serve on one data dir forked the node's own chain, and the node then refused to start".
- `r_single_writer` is to be checked by "a second serve or stdio on a data directory another process holds refuses to start, names the holder and changes nothing".
- `r_single_writer` says "only the process that holds the lock signs: when a serve holds the directory, local signing operations hand their facts to it and it signs them one at a time, so concurrent local writes never become two successors of the node's own head".
- `r_single_writer` is to be checked by "eight concurrent local publishes through one serve are all admitted, in one chain, and the node records no fork of its own identity".
- `r_single_writer` is to be checked by "a lock left by the last life of this very process (a restarted container: same host, same pid) is stale; one this process holds is not".
- `r_compat_parity` is about `enox`.
- `r_compat_parity` binds as `must`.
- `r_compat_parity` says "the Enox tools answer like the Enox they replace on the same data: recall uses meaning as well as names, semantic_search carries age_days and stale, proof_depth is an integer, the embedder runs in bounded memory and survives writes during its read, updates and deletes stay fast, a read after a write meets the one-second bound under load, and why agrees with ask".
- `r_compat_parity` is stated in "side-by-side comparison with the base Enox on the owner's data, 2026-09-27 (private report, not in the repo)".
- `r_compat_parity` is to be checked by "recall finds an entity from a natural-language question that shares no word with its name".
- `r_compat_parity` is to be checked by "semantic_search results carry age_days and stale like the base".
- `r_compat_parity` is to be checked by "a fractional proof_depth is refused".
- `r_compat_parity` is to be checked by "the embedder embeds a book of mixed text lengths in bounded memory and finishes although writes land during its read".
- `r_compat_parity` is to be checked by "update_assertion and delete_assertion answer within 100 ms and a read after a write within one second while writes keep arriving".
- `r_compat_parity` is to be checked by "why agrees with ask for every literal ask returns, including conf".
- `r_compat_parity` says "a timing bound in a check is met by the median of repeated answers on a shared machine, and every single answer still stays under one second".
- `r_public_url_local` is about `transport`.
- `r_public_url_local` binds as `must`.
- `r_public_url_local` says "a node served behind a public URL still accepts signed requests from its own machine's local tools addressed to its local address; a request signature binds to whichever of the node's own addresses it was sent to, never to a foreign one".
- `r_public_url_local` is stated in "deploying rofl.enox.dev, 2026-09-28: with --public-url set, import_enox and assert run on the host could not reach their own serve".
- `r_public_url_local` is to be checked by "a node with a public URL admits an operator-signed local import sent to 127.0.0.1 and still refuses a signature made for another host".
- `r_mcp_oauth` is about `access`.
- `r_mcp_oauth` binds as `must`.
- `r_mcp_oauth` says "a node behind a public URL lets a hosted MCP client (claude.ai connectors and the like) connect through the MCP authorization flow: OAuth 2.1 authorization code with PKCE S256 only, dynamic client registration, protected-resource and authorization-server metadata under /.well-known, and a 401 carrying WWW-Authenticate with resource_metadata; the existing bearer header keeps working".
- `r_mcp_oauth` says "only the owner can approve: the authorize page grants nothing until the owner proves the operator secret on that page, it names the client and the exact redirect host being approved, and wrong secrets are rate-limited and never distinguishable by timing".
- `r_mcp_oauth` says "a code is single-use, lives at most a minute, and is redeemed only by the client it was issued to, with the same redirect_uri and the matching PKCE verifier; access tokens are short-lived, refresh tokens rotate on use and a reused refresh token revokes its whole family; tokens are stored only as hashes and the owner can list and revoke them".
- `r_mcp_oauth` says "a token issued through OAuth acts as the owner through a grant the owner can revoke, and is limited to the MCP endpoint of this node (audience-bound); the public pages, including the authorize page, reveal no host paths, user names or key locations".
- `r_mcp_oauth` is stated in "owner 2026-09-29: the claude.ai connector cannot reach FKTS with header-only auth; implement OAuth, and only the owner connects to the personal graph".
- `r_mcp_oauth` is to be checked by "a client registered dynamically completes authorize with the owner's secret, PKCE S256 and its redirect_uri, gets an access token, and lists tools over /mcp with it".
- `r_mcp_oauth` is to be checked by "authorize without the owner's secret, with a wrong secret, with plain PKCE, with a redirect_uri other than the registered one, or a code redeemed twice or by another client, yields no token".
- `r_mcp_oauth` is to be checked by "a reused refresh token revokes its family, a revoked or expired access token gets 401, and an access token minted for another resource is refused".
- `r_oauth_lockout` is about `access`.
- `r_oauth_lockout` binds as `must`.
- `r_oauth_lockout` says "wrong operator secrets on the authorize page are counted per source address, not per node, so strangers cannot lock the owner out; the source address is the peer socket's, or the address a proxy on the node's own machine reports, and a reported address is trusted only when the peer is loopback; a node-wide ceiling far above one person's mistakes still bounds a distributed guess".
- `r_oauth_lockout` is stated in "lead's verification of r_mcp_oauth, 2026-09-29: five wrong secrets from anyone locked every approval, the owner's included, for 15 minutes".
- `r_oauth_lockout` is to be checked by "wrong secrets from one address lock that address only: the owner approves from another address meanwhile, and a forwarded address from a non-loopback peer is ignored".
- `r_oauth_lockout` says "an IPv6 source counts as its /64, since one party owns a whole /64; and the node-wide ceiling never refuses an address that has no failures of its own inside the window, so a crowd of fresh addresses slows guessing across the crowd but never locks out the owner; with a node-generated secret of 256 bits, per-source limits already bound a distributed guess".
- `r_oauth_lockout` is to be checked by "a hundred and one wrong secrets from distinct IPv6 addresses in one /64 lock that /64 only, and the owner at a fresh address still approves after any number of wrong secrets from other addresses".
- `r_empty_explains` is about `hybrid`.
- `r_empty_explains` binds as `must`.
- `r_empty_explains` says "an answer with no rows says why whenever the cause is in the question: a bare lowercase word where the stored values are strings (edge(F, S, supersedes, T) while 'supersedes' as a string holds rows) names the quoted form; a relation, predicate or constant that occurs nowhere is named with the nearest names that do occur; an unknown perspective lists the perspectives that exist, or says that none do".
- `r_empty_explains` says "a question that has no rows for a reason outside it (the data simply holds none) still answers empty with no note, so the note is never noise".
- `r_empty_explains` says "a note costs the question no more than one second on a book the size of the owner's: the names it offers come from what the node already keeps, never from a scan of a whole relation for each question, so a missed lookup stays as cheap as a hit".
- `r_empty_explains` is stated in "owner's claude.ai session on rofl.enox.dev, 2026-10-03".
- `r_empty_explains` is to be checked by "ask with an unquoted relation, a misspelt relation, an unknown predicate or an unknown perspective answers no rows with a note naming the cause and the nearest existing names".
- `r_empty_explains` is to be checked by "ask whose question is well formed but matches nothing answers no rows and no note".
- `r_empty_explains` is to be checked by "on an owner-sized book a misspelt relation and an unknown constant are answered with their note within one second".
- `r_claimed_author` is about `hybrid`.
- `r_claimed_author` binds as `must`.
- `r_claimed_author` says "every read tool that returns an edge (query_graph, explore, traverse, recent_activity, recall, semantic_search) shows both who signed it and who claims it".
- `r_claimed_author` says "a write through the MCP tools claims its caller: the asserted_by the caller passes, else the name of the OAuth client the owner approved, else operator; never agent:unknown and never empty".
- `r_claimed_author` is stated in "owner's claude.ai session on rofl.enox.dev, 2026-10-03".
- `r_claimed_author` is to be checked by "a write over OAuth without asserted_by is claimed by the approved client's name, and every read tool shows asserted_by and claimed_by on that edge".
- `r_recent_order` is about `hybrid`.
- `r_recent_order` binds as `must`.
- `r_recent_order` says "recent_activity lists the newest writes first, in the same order with or without a limit, newest by the time they were written".
- `r_recent_order` is stated in "owner's claude.ai session on rofl.enox.dev, 2026-10-03".
- `r_recent_order` is to be checked by "recent_activity with and without a limit agrees on its first rows, and a write made now comes first in both".
- `r_search_latency` is about `hybrid`.
- `r_search_latency` binds as `must`.
- `r_search_latency` says "a semantic search on the owner's book is answered within ten seconds of being asked when at most a hundred items are new to embed; the embedder keeps its index in memory between searches instead of rebuilding it from the log for each one".
- `r_search_latency` says "the embedder stays inside its memory limit on the owner's book (it was killed by the OOM killer at 2.6 GB on 2026-10-02) and signs each request just before sending it, so long work never makes a request stale".
- `r_search_latency` is stated in "owner's claude.ai session on rofl.enox.dev, 2026-10-03".
- `r_search_latency` is to be checked by "a second search on an unchanged book is answered within ten seconds, and a search after five new facts within ten seconds too".
- `r_search_latency` is to be checked by "an embedder whose embedding takes longer than the freshness window still has every request admitted".
- `r_stats_bounded` is about `hybrid`.
- `r_stats_bounded` binds as `should`.
- `r_stats_bounded` says "graph_stats answers totals, every relation and the twenty largest domain and type buckets with a count of the rest by default, and the whole breakdown only when asked for it; this is a deliberate departure from the Enox it replaces".
- `r_stats_bounded` is stated in "owner's claude.ai session on rofl.enox.dev, 2026-10-03".
- `r_stats_bounded` is to be checked by "graph_stats by default stays under 4 KB on the owner's book and its full form still matches the Enox breakdown".
- `r_one_fact_id` is about `hybrid`.
- `r_one_fact_id` binds as `must`.
- `r_one_fact_id` says "an edge has one name a caller can use everywhere: every tool that takes a fact id accepts either the Enox fact_id or the fact id that ask returns, and every write or read that names an edge returns both".
- `r_one_fact_id` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_one_fact_id` is to be checked by "update_assertion, delete_assertion and why accept either the Enox fact_id or the fact id ask returns, and add_assertion returns both".
- `r_live_view` is about `hybrid`.
- `r_live_view` binds as `must`.
- `r_live_view` says "ask answers live(F, S, R, T): the edges whose latest assertion holds them above confidence zero, and for an attribute that holds one value (an entity's label, description, type, domain, an edge's context) only the value its latest write gives, by the order the node received them; edge(F, S, R, T) stays the whole history".
- `r_live_view` says "a grant to a grantee that a newer grant to the same grantee replaces is no longer live, so the grants live at any moment are the ones in force".
- `r_live_view` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_live_view` is to be checked by "after delete_assertion the edge is gone from live and still in edge with confidence zero".
- `r_live_view` is to be checked by "after update_node only the new description holds in live while the old one stays in edge".
- `r_live_view` is to be checked by "a grant replaced by a newer grant to the same grantee leaves exactly one grant in live".
- `r_edge_context_stays` is about `hybrid`.
- `r_edge_context_stays` binds as `must`.
- `r_edge_context_stays` says "the context given to add_assertion belongs to that edge only: a node the call creates gets no description from it".
- `r_edge_context_stays` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_edge_context_stays` is to be checked by "add_assertion that creates its target node leaves that node without a description and keeps the context on the edge".
- `r_retract_node` is about `hybrid`.
- `r_retract_node` binds as `must`.
- `r_retract_node` says "the owner can retract a node with one tool call: every fact about it and every edge touching it is retracted in one batch, so it leaves every Enox read and live, and stays in the log as history".
- `r_retract_node` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_retract_node` is to be checked by "retract_node removes a node and its edges from explore, traverse, query_graph and live in one batch, and they remain in edge with confidence zero".
- `r_delete_any_perspective` is about `hybrid`.
- `r_delete_any_perspective` binds as `must`.
- `r_delete_any_perspective` says "delete_assertion retracts a fact the owner asserted under any perspective, not only the Enox one".
- `r_delete_any_perspective` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_delete_any_perspective` is to be checked by "delete_assertion retracts a fact asserted through assert under another perspective".
- `r_assert_receipt` is about `hybrid`.
- `r_assert_receipt` binds as `must`.
- `r_assert_receipt` says "every write answers what it wrote: the batch digest, the batch's position in its identity's chain, and the id of every fact admitted".
- `r_assert_receipt` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_assert_receipt` is to be checked by "assert returns the batch digest, its chain position and every admitted fact id, and they match chain and ask".
- `r_introspect` is about `hybrid`.
- `r_introspect` binds as `must`.
- `r_introspect` says "a caller learns the query language without guessing: one tool lists every predicate ask answers with its arity and meaning, every perspective present with its fact count, and the units (confidence in per mille in conf and asserted, 0..1 in the Enox tools); the ask tool points to it".
- `r_introspect` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_introspect` is to be checked by "the schema tool lists every predicate ask answers with its arity and every perspective present, and asking each listed predicate with its arity is never refused".
- `r_query_errors` is about `hybrid`.
- `r_query_errors` binds as `should`.
- `r_query_errors` says "every malformed question gets one kind of answer: a wrong arity is a note for every predicate, a conjunction that is not well formed, or a negation no other literal binds, gets one explanation without the engine's internal wording, answered/3 names its variables, an empty answer whose facts exist under another perspective names that perspective, and a hash-like id gets no nearest names".
- `r_query_errors` is stated in "narrowed 2026-10-04 so r_conjunction can answer well-formed conjunctions; the refusal without engine internals stays for malformed ones".
- `r_query_errors` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_query_errors` is to be checked by "wrong arity, a conjunction, a negation and a fact held only under another perspective each get one consistent explanation without engine internals".
- `r_engine_memory_wall` is about `hybrid`.
- `r_engine_memory_wall` binds as `must`.
- `r_engine_memory_wall` says "an engine that refuses every operation because it is at the memory it may use is never reported as the question's fault: each question gets 503 engine_out_of_memory, health names the wall and since when, and the node answers again once memory is freed".
- `r_engine_memory_wall` is stated in "rofl.enox.dev answered every ask bad_query from 2026-12-14 16:42Z while health was clean: the engine's memory watcher counted the whole machine and refused, and the node blamed the question".
- `r_engine_memory_wall` is to be checked by "an engine at its memory wall: 503 engine_out_of_memory and a health warning, never bad_query; answers again once memory is freed".
- `r_bounded_reads` is about `hybrid`.
- `r_bounded_reads` binds as `should`.
- `r_bounded_reads` says "reads that grow with the log page: chain takes a limit and a cursor; semantic_search cuts descriptions to a length the caller may set (300 characters by default); why and whynot answer only for books whose facts the question can match, and an axiom names its batch, its admission number and its claim".
- `r_bounded_reads` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_bounded_reads` is to be checked by "chain pages with a limit, semantic_search cuts descriptions to the cap, and why on an Enox edge answers once with the batch and claim of its axiom".
- `r_tool_list_clean` is about `hybrid`.
- `r_tool_list_clean` binds as `should`.
- `r_tool_list_clean` says "tools/list offers only tools that work on this node, and re-adding a deleted edge answers that it was restored".
- `r_tool_list_clean` is stated in "owner's claude.ai retest of rofl.enox.dev, 2026-10-04".
- `r_tool_list_clean` is to be checked by "tools/list holds no tool described as not offered, and re-adding a deleted edge answers restored".
- `r_ask_at_revision` is about `hybrid`.
- `r_ask_at_revision` binds as `must`.
- `r_ask_at_revision` says "ask takes a log head digest and answers exactly as the node would have answered when that head was its latest, so several questions read one state; a head the node no longer can answer at is refused with the oldest head it can".
- `r_ask_at_revision` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_ask_at_revision` is to be checked by "two asks at the same head answer the same rows while writes land between them, and an ask at a head older than the node keeps is refused naming the oldest it keeps".
- `r_ask_since` is about `hybrid`.
- `r_ask_since` binds as `must`.
- `r_ask_since` says "a caller can ask what is new: ask takes a batch digest and answers only the rows from facts admitted after that batch, in one perspective if one is named, at the cost of the new facts and not of the whole log".
- `r_ask_since` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_ask_since` is to be checked by "ask since a digest answers only the facts admitted after it, and its cost on an owner-sized book grows with the new facts, not the log".
- `r_admission_order` is about `hybrid`.
- `r_admission_order` binds as `must`.
- `r_admission_order` says "every row ask answers can carry the admission number of the batch that made it true, and rows can be ordered by it; the admission number is the node's documented order of writes, the same on every read and after a restart".
- `r_admission_order` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_admission_order` is to be checked by "ask ordered by admission lists rows in the order their batches were admitted, the same after a restart".
- `r_assert_then_ask` is about `hybrid`.
- `r_assert_then_ask` binds as `must`.
- `r_assert_then_ask` says "a write can carry a question that the node answers at the head right after that write's batch, before any other batch is admitted, so a session claims and learns whether it won in one call".
- `r_assert_then_ask` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_assert_then_ask` is to be checked by "two sessions that claim the same task at once each get an answer naming the same single winner, and no batch lands between a claim and its answer".
- `r_knew_head` is about `hybrid`.
- `r_knew_head` binds as `should`.
- `r_knew_head` says "a batch may name the log head its author had read when writing it, signed with the batch, so work done offline can be merged knowing what its author knew".
- `r_knew_head` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_knew_head` is to be checked by "a batch that names the head its author knew keeps it through admission, mirroring and a restart, and a forged head breaks the signature".
- `r_one_time` is about `hybrid`.
- `r_one_time` binds as `must`.
- `r_one_time` says "every time a tool shows is one form, ISO 8601 in UTC with milliseconds; and each batch carries the node's own admission time as a fact, so a lease is measured by the log and not by a writer's clock".
- `r_one_time` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_one_time` is to be checked by "every tool shows times in one form, and a lease that expires by the node's admission times expires whatever time its writer claimed".
- `r_conjunction` is about `hybrid`.
- `r_conjunction` binds as `must`.
- `r_conjunction` says "ask answers a conjunction of literals, and the negation of a literal whose variables the rest binds, within the same budget as every question, with each row a binding of all named variables".
- `r_conjunction` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_conjunction` is to be checked by "ask answers a conjunction joining edge and conf, refuses an unbound negation with a note, and stops at the budget with the budget named".
- `r_owner_rules` is about `hybrid`.
- `r_owner_rules` binds as `must`.
- `r_owner_rules` says "rules in the owner's own book run on the node: ask and why answer their derived predicates, why names the rules and facts a derivation used, and rules from any other book still run only where r_foreign_rules_opt_in lets them".
- `r_owner_rules` says "a rule never concludes a built-in predicate, runs inside the rule budget, and a rule that breaks either is refused at admission with the reason, so derived answers can never change what is stored or who may read it".
- `r_owner_rules` says "a rule signed by a session the owner has currently delegated runs as the owner's own; when that delegation ends, its rules go inert".
- `r_owner_rules` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_owner_rules` is to be checked by "a rule in the owner's book derives a predicate that ask answers and why explains with that rule".
- `r_owner_rules` is to be checked by "a rule that concludes a built-in predicate or exceeds the budget is refused at admission and stored facts and grants are unchanged".
- `r_owner_rules` is to be checked by "a rule written by a delegated session derives for the owner, and goes inert once that session is revoked".
- `r_owner_rules` is to be checked by "probe: twin rule texts, a retired rule under negation, a mixed batch".
- `r_owner_rules` is to be checked by "an aggregate reads its literals from the books a rule names, a fact of the rules lives in its author's book".
- `r_owner_rules` is to be checked by "a runaway rule of the owner is refused by the trial in a fork of the kept world, and the world and its subscribers are untouched".
- `r_session_identity` is about `hybrid`.
- `r_session_identity` binds as `must`.
- `r_session_identity` says "each session the owner approves over OAuth writes as its own identity, delegated by the owner's identity and named after its grant, so the signer of a write says which session made it; revoking the grant ends that identity's delegation".
- `r_session_identity` says "a session never acts for the owner's keys or credentials: operator_token, the OAuth grant list and revocation, key rotation, recovery and checkpoints answer only the owner's own credential, while a session's ordinary writes, retract_node included, are signed as the session".
- `r_session_identity` says "when the owner's key rotates, every session identity derived from it is retired, and a hosted client approves again to write".
- `r_session_identity` says "a grant or an export that covers the owner's book covers what the owner's sessions (the identities this node derived for its approved grants) wrote while they were delegated, and nothing anyone else wrote: revoking a session or rotating the owner's key stops a session's new writes, never what readers already may read".
- `r_session_identity` says "the owner's sessions act on the owner's facts as the owner does: a retraction, an update or a new confidence that a session writes for a fact the owner or another of its sessions asserted counts in live, conf and every Enox read alike, so the Enox view and live never disagree about what holds".
- `r_session_identity` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_session_identity` is to be checked by "two OAuth sessions write as two distinct identities delegated by the owner, neither can sign as the other or as the owner, and a revoked session can no longer write".
- `r_session_identity` is to be checked by "a session token is refused for operator_token, the OAuth grant list and revocation, and after the owner's key rotates no session identity can write until approved again".
- `r_session_identity` is to be checked by "a reader granted the owner's book reads what a session wrote while delegated, still reads it after the session is revoked, and a stranger reads none of it".
- `r_session_identity` is to be checked by "a session that deletes an edge the owner or another session asserted removes it from live and from every Enox read alike, and conf shows it retired".
- `r_session_identity` is to be checked by "a rule of a reader the owner granted reads what a session wrote; a rule of a stranger does not".
- `r_perspective_export` is about `hybrid`.
- `r_perspective_export` binds as `should`.
- `r_perspective_export` says "the owner can export the live facts of one perspective as a deterministic sorted dump, byte-identical for the same state, fit for keeping in git".
- `r_perspective_export` is stated in "owner 2026-10-04: coordination of parallel sessions, part B in full".
- `r_perspective_export` is to be checked by "two exports of one perspective at the same head are byte-identical, and an export after a retraction no longer holds the retracted fact".
- `r_attribute_delete_explains` is about `hybrid`.
- `r_attribute_delete_explains` binds as `should`.
- `r_attribute_delete_explains` says "delete_assertion given the id of a node's attribute fact (its label, description, type, domain) says what that fact is and which tool changes or retracts it, instead of answering not found".
- `r_attribute_delete_explains` is stated in "lead's verification of r_delete_any_perspective, 2026-10-04: deleting an enox:label fact by its id answered 'not found' although the fact exists".
- `r_attribute_delete_explains` is to be checked by "delete_assertion with an attribute fact's id names the node and attribute and points to update_node or retract_node".
- `r_heap_headroom` is about `hybrid`.
- `r_heap_headroom` binds as `must`.
- `r_heap_headroom` says "on the owner's book the node stays inside the heap its unit gives it with room to spare, while hosted sessions and the embedder call it at once: no single read costs memory in proportion to the whole book, and reads that would together exceed the heap wait their turn instead of crashing the node".
- `r_heap_headroom` says "graph_stats answers from counts the node keeps as facts are admitted, so a call costs milliseconds and no memory that grows with the book".
- `r_heap_headroom` is stated in "deploy of 976f7b1 to rofl.enox.dev, 2026-10-04: three concurrent graph_stats on a copy of the owner's book exhaust a 1 GB heap (each call ~11 s and ~150 MB); prod crashed with Reached heap limit while the embedder polled and one graph_stats ran".
- `r_heap_headroom` is to be checked by "on an owner-sized book under a 1 GB heap, ten concurrent graph_stats, recall and ask calls while an embedder polls leave the node alive and answering, and graph_stats answers within 200 ms".
- `r_session_no_access_control` is about `access`.
- `r_session_no_access_control` binds as `must`.
- `r_session_no_access_control` says "who may read is the owner's decision alone: a session may not assert a grant, an export, a delegation, a trust or a follow, and such a fact from a session is refused at admission with the reason; rules stay allowed under r_owner_rules".
- `r_session_no_access_control` is stated in "lead's verification of r_session_identity at de4bee7, 2026-10-04: a session granted a stranger its own book, and the stranger read a copy of the owner's edge the session had retracted".
- `r_session_no_access_control` is to be checked by "a session's grant, export, delegation, trust or follow is refused at admission, a stranger it named reads nothing, and the owner's grant still works".
- `r_typed` says "every requirement is of exactly one kind from the closed list".
- `r_typed` is stated in "owner 2026-09-26".
- `r_typed` is to be checked by "a requirement with an unknown kind fails typing".
- `r_balanced` is about `spec`.
- `r_balanced` binds as `must`.
- `r_balanced` says "the restricting kinds, security, reliability, constraint and gate, and the enabling kinds, feature and model, stay within a factor of one and a half of each other, and no kind is empty; a skew fails the spec check".
- `r_balanced` is stated in "owner 2026-09-26: a skew must be caught at once".
- `r_balanced` is to be checked by "flipping features to security past 3/2 fails balance".

### Подписки, виды, хуки, код и поды (2026-11 и 2026-12)

> Эти возможности пришли в `fkts/` раньше требований; здесь они записаны по `fkts/README.md` и по тестам, которые их держат.

Требования раздела:

- `r_subscribe` is about `hybrid`.
- `r_subscribe` binds as `must`.
- `r_subscribe` says "a subscription to one positive literal is sent the whole answer once and then, after every admitted batch, only the rows that came and went, equal to what ask answers at that head; a frame's cost grows with the rows that moved, not with the book".
- `r_subscribe` says "a rule added, retired or switched on again, and a grant given, revoked or expired, reach a subscriber as deltas; where the rows cannot be carried over, the whole answer is sent again and the frame says why".
- `r_subscribe` is stated in "fkts/README.md#9".
- `r_subscribe` is to be checked by "a rule added, a rule retired, a grant given: the frame costs the rows that moved, flat in the rule world's N".
- `r_subscribe` is to be checked by "one fact's batch reaches a subscriber of a literal of N rows in time flat in N; 100 subscribers share one watch".
- `r_subscribe` is to be checked by "a rule added, retired and switched on again, and a grant it reads by revoked, given and expired, reach a subscriber as deltas".
- `r_subscribe` is to be checked by "an author's first rules: a world where there was none, its rows sent as added, saying the world was built whole".
- `r_subscribe` is to be checked by "a world the node must build anew (its rules ran out of their budget) sends its readers the answer whole, by whole, saying why".
- `r_subscribe` is to be checked by "the rebuild oracle says no where ask says yes: a kept rule world that lost a rule behind the node's back".
- `r_subscribe` is to be checked by "a subscriber to red(P, X) is sent the whole answer, then +2 on the update and −1 on an acceptance; the journal says why".
- `r_subscribe_access` is about `access`.
- `r_subscribe_access` binds as `must`.
- `r_subscribe_access` says "a subscriber is sent only the rows ask would answer it at that moment, on every path by which its access changes: grant, export, expiry, revocation".
- `r_subscribe_access` is stated in "fkts/README.md#9".
- `r_subscribe_access` is to be checked by "a subscriber sees only what it may read: no grant, nothing; a grant, the rows; the grant expired, nothing again".
- `r_view` is about `hybrid`.
- `r_view` binds as `must`.
- `r_view` says "a view is a fact in the owner's book naming a literal; the node serves its page, and the page shows that literal's subscription".
- `r_view` is stated in "fkts/README.md#9".
- `r_view` is to be checked by "a view published in the owner's book is served as a page and its events are the literal's subscription".
- `r_view_page_safe` is about `access`.
- `r_view_page_safe` binds as `must`.
- `r_view_page_safe` says "the view page runs only its own script, talks only to its own origin and is framed by nobody, and no request path a URL parser would read as another host or directory is served".
- `r_view_page_safe` is stated in "fkts/README.md#9".
- `r_view_page_safe` is to be checked by "a request path that is not one single-slash absolute path is refused: the view page is never served under //host".
- `r_view_page_safe` is to be checked by "the view page fetches only its own origin, from the view's owner and name, under a CSP that holds its own script".
- `r_view_link` is about `access`.
- `r_view_link` binds as `must`.
- `r_view_link` says "a view link opens one view of one node, by its definition at signing, with its issuer's own access, until it expires, is revoked, its key stops being valid or the view is redefined; each of these also ends the streams already open, with no moment between an open's checks and its stream".
- `r_view_link` says "the link is never in a request line, has one spelling, names the node it is for, and its open streams are bounded".
- `r_view_link` is stated in "fkts/README.md#9".
- `r_view_link` is to be checked by "a link is bound to the view's definition: redefined, its open stream ends and the link opens nothing".
- `r_view_link` is to be checked by "a revoke admitted while a link's stream opens always ends the stream".
- `r_view_link` is to be checked by "a revoke queued behind a link's open ends the stream, and one queued before refuses the open: no slot between check and registration".
- `r_view_link` is to be checked by "rotating the issuer's key ends its links' open streams".
- `r_view_link` is to be checked by "view_link takes the node's identity from an unauthenticated health only over loopback or HTTPS; otherwise --aud, which health must match".
- `r_view_link` is to be checked by "open streams are capped per link and per reader; a forged link is refused without waiting on the node's queue".
- `r_view_link` is to be checked by "a link has one spelling: a non-canonical base64url of its claims or signature is refused".
- `r_view_link` is to be checked by "a grantee's view link opens the view's stream with the grantee's rows only; another view, another node, expired, tampered, revoked links are refused; the link is never in a request line".
- `r_one_key_one_identity` is about `identity`.
- `r_one_key_one_identity` binds as `must`.
- `r_one_key_one_identity` says "a key signs for one identity only: an identity document listing a key that another identity's document already lists is refused".
- `r_one_key_one_identity` is stated in "fkts/README.md#9".
- `r_one_key_one_identity` is to be checked by "an identity document listing another identity's key is refused: a key signs for one identity only".
- `r_hook` is about `hybrid`.
- `r_hook` binds as `must`.
- `r_hook` says "an outside event is admitted as the node's own facts only when its delivery is signed with the secret of a hook set up on the node's disk, and a rule over those facts may derive an intent".
- `r_hook` is stated in "fkts/README.md#13".
- `r_hook` is to be checked by "a signed hook delivery becomes the node's facts and a rule over them an intent; a bad signature or an unknown hook is refused".
- `r_library_from_git` is about `hybrid`.
- `r_library_from_git` binds as `must`.
- `r_library_from_git` says "a ROFL library or a tree of books is kept on a node with Git as its source: a scan publishes only what changed and retires what is gone; an edit made on the node goes back to Git by an intent and leaves once Git holds it".
- `r_library_from_git` says "landed pull requests, and open ones that wait for the owner, are facts of the scan, and a rule over them may wake an executor once".
- `r_library_from_git` is stated in "fkts/README.md#13".
- `r_library_from_git` is to be checked by "a word written as a string is read into the library's atoms, from a book the library may read".
- `r_library_from_git` is to be checked by "a pull request waits for the owner: green, not a draft, mergeable; retired when it stops; kept when GitHub does not answer".
- `r_library_from_git` is to be checked by "watch asks GitHub every poll and publishes only when what awaits changed".
- `r_library_from_git` is to be checked by "a pull request labelled queue does not wait for the owner: the merge train lands it".
- `r_library_from_git` is to be checked by "a landed pull request is a fact of the scan, and a rule over it wakes the routine once".
- `r_library_from_git` is to be checked by "an executor of its own, with no fact yet, wakes on what the library says wake of".
- `r_library_from_git` is to be checked by "the scan maps Git into rules, an edit on the node goes to Git by an intent and leaves when Git holds it".
- `r_library_from_git` is to be checked by "a tree of books is kept from Git: each leaf directory a book with its parent's files, retired when gone, exported".
- `r_code_questions` is about `hybrid`.
- `r_code_questions` binds as `must`.
- `r_code_questions` says "the owner's questions over a directory of code are kept answered as its files change, by the engine's JS model and the owner's own rules, each answer a signed fact of the node".
- `r_code_questions` is stated in "fkts/README.md#10".
- `r_code_questions` is to be checked by "code: one engine keeps the owner's questions answered, its own rules over the JS model's, as files change".
- `r_pods` is about `architecture`.
- `r_pods` binds as `must`.
- `r_pods` says "a corpus split over several engine processes answers exactly as one engine over the whole, after a load, an edit, a new file and a deletion; a process that reaches its wall refuses and names it".
- `r_pods` is stated in "fkts/README.md#11".
- `r_pods` is to be checked by "probe: chain over three pods; a new re-exporting file; a named re-export with rename; the middle of the chain deleted".
- `r_pods` is to be checked by "pods: the coordinator subscriber equals the whole world after a load, a local edit, a cross-file edit and a deletion".
- `r_pods` is to be checked by "pods: a pod that reaches its wall refuses, and the federation refuses to stand up, saying the wall".

### Архитектура FKTS (решения 2026-09-26)

> Минимализм, надёжность, масштабируемость. Один процесс Node на узел, ноль
> runtime-зависимостей (как у rofl), движок вывода — Rust `rofl-serve` через
> `RoflPort` (дочерний процесс, пять глаголов: load/assert/tick/ask/state плюс
> why/whynot/retract/excise).
>
> 1. Истина — журнал. Хранимое — это только принятые подписанные батчи:
>    `log/<book>/<digest>.jsonl` + `.manifest.json` (по идентичности: две
>    идентичности могут подписать побайтно одинаковый JSONL), запись через
>    временный файл, fsync и rename; индекс батчей — дозаписываемый
>    `log/index.jsonl`. Ничего, кроме журнала, не является первичным.
> 2. Всё остальное пересчитываемо: состояние движка восстанавливается
>    повтором журнала; снапшот `state` — только кэш ускорения старта, с
>    digest журнала, на котором он снят; не совпал — выбрасывается.
> 3. Канонизация — RFC 8785 (JCS). Строка JSONL = JCS одного факта;
>    digest батча = SHA-256 байтов JSONL; `fact_id` = SHA-256 от JCS массива
>    `[source, relation, target]`. Этим закрыт открытый вопрос `r_fact_id_derived`.
> 4. Подпись — Ed25519 над `"enox-batch-v1\n" + JCS(манифест без sig)`
>    (разделение доменов). Манифест несёт: identity, key id, prev (digest
>    предыдущего батча этой идентичности), claimed_at, count, digest, sig —
>    и подписано всё, кроме самой подписи: иначе `prev` можно переписать
>    на чужом настоящем батче, и цепочка стала бы заявленной, а не доказанной.
> 5. Допуск: проверка подписи → ключ действовал в claimed_at → цепочка (prev
>    совпадает с головой) → окно свежести (|claimed_at − received_at| ≤ 300 с,
>    как допуск часов в Kerberos) → факты грузятся в движок с `who =
>    identity`, то есть только в книгу подписанта. Квитанция — received_at и
>    digest, дозаписью в индекс.
> 6. Ключ сервера — файл 0600 вне журнала; у людей — системный keychain.
> 7. HTTP: `GET /.well-known/enox/identity` (подписанная история ключей),
>    `POST /batches` (допуск), `GET /feeds/<identity>?after=<digest>` (батчи
>    как есть, с исходными подписями), `POST /ask` (запрос с why, в пределах
>    книг, которые запрашивающему разрешено видеть), `GET /health`.
>    Запросы к закрытому подписываются по RFC 9421 (HTTP Message Signatures).
> 8. Эмбеддинги, извлечение через LLM, MCP — исполнители и адаптеры поверх
>    ядра, не часть ядра: ядро работает без них.
> 9. Масштаб: журнал разбит по идентичностям, движок — Rust; повтор журнала
>    линеен по числу фактов.

Требования раздела:

- `r_log_is_truth` is about `architecture`.
- `r_log_is_truth` binds as `must`.
- `r_log_is_truth` says "the only primary data is the append-only log of admitted signed batches; every other store is rebuilt from it".
- `r_log_is_truth` is stated in "architecture 2026-09-26".
- `r_log_is_truth` is to be checked by "delete everything except the log, restart, and every ask returns the same answers".
- `r_snapshot_is_cache` is about `architecture`.
- `r_snapshot_is_cache` binds as `must`.
- `r_snapshot_is_cache` says "a node opens by replaying its log, and does so within 30 seconds for 200000 facts; a cache of engine state exists only while it opens faster than replay and always proves it was built from the same batches as the log".
- `r_snapshot_is_cache` is stated in "architecture 2026-09-26".
- `r_snapshot_is_cache` is to be checked by "a node holding 200000 facts reopens from its log within 30 seconds".
- `r_zero_deps` is about `architecture`.
- `r_zero_deps` binds as `must`.
- `r_zero_deps` says "the server has one runtime npm dependency, the ROFL engine (@grafema/rofl, pinned to one version); otherwise it uses node built-ins".
- `r_zero_deps` is stated in "architecture 2026-09-26".
- `r_zero_deps` is to be checked by "package.json declares one dependency, the ROFL engine".
- `r_core_without_executors` is about `architecture`.
- `r_core_without_executors` binds as `must`.
- `r_core_without_executors` says "the core admits, stores and answers with no embedding model, LLM or MCP present".
- `r_core_without_executors` is stated in "architecture 2026-09-26".
- `r_core_without_executors` is to be checked by "the full test suite passes with no network and no model files".
- `r_mcp_adapter` is about `architecture`.
- `r_mcp_adapter` binds as `must`.
- `r_mcp_adapter` says "agents reach a node over MCP streamable HTTP with tools to ask, explain with why and whynot, and assert facts as the node's own identity; the adapter is a thin layer over the same admission and access rules".
- `r_mcp_adapter` is stated in "loop goal 2026-09-26: a full replacement for the Enox node".
- `r_mcp_adapter` is to be checked by "an MCP client lists the tools, asserts a fact, and asks it back with why, all under the node's access rules".
- `r_executors_off_read_path` is about `architecture`.
- `r_executors_off_read_path` binds as `must`.
- `r_executors_off_read_path` says "an executor such as an embedder runs outside the process that answers reads, so a busy executor never delays an ask".
- `r_executors_off_read_path` is stated in "migration rehearsal 2026-09-26: smart-node MCP reads hung over 60 s while its embed worker ran".
- `r_executors_off_read_path` is to be checked by "an ask answers within one second while an executor saturates its CPU budget".
- `r_executors_off_read_path` is to be checked by "an executor over its CPU budget is stopped by the soft limit's SIGXCPU, not the hard limit's SIGKILL".

### Идентичность, подпись и время

> Решение владельца 2026-09-26: приватность, аутентификация и доступ
> закладываются с первого дня одним простым механизмом, без церемоний и без
> «потом». Пользователь работает с именами (`prod-host`, `alice@example.org`,
> «поделиться с Катей») и ничего не знает о ключах — как wget ничего не
> спрашивает про TLS handshake. Ключи всплывают только когда что-то не так,
> и объясняются через `whynot`.
>
> Механизм, целиком: у идентичности есть ключ Ed25519; публикуется батч —
> канонический JSONL и манифест с digest; подписывается digest; батчи одной
> идентичности сцеплены digest'ами предыдущих; допуск кладёт факт только в
> книгу подписанта; доступ — подписанные гранты-факты; приватное шифруется
> под получателя. Всё остальное — rofl-правила над фактами о ключах, грантах
> и доверии.
>
> Время бывает трёх видов, и правило обязано сказать, на какой опирается:
> порядок в цепочке (доказан), время получения (наблюдено мной), заявленное
> время подписи (утверждение подписанта, самое слабое). Подпись задним
> числом возможна, но батч мы получаем в известный нам момент: если
> заявленное время слишком далеко от времени получения, подпись протухла, и
> мы просим переподписать. Так окно свежести ограничивает, насколько далеко
> назад может «соврать» украденный ключ.

> Решения реализации ядра (исполнитель, приняты 2026-09-26): имя
> идентичности 1–128 символов `[A-Za-z0-9._@-]`; книга = `b_` + 16 hex
> SHA-256 имени; key_id = SHA-256 публичного ключа, ключи и подписи в
> base64url; файл ключа 0600 в каталоге 0700, вне журнала; документ
> идентичности подписан над `"enox-identity-v1\n" + JCS(doc)`; первый
> контакт — доверие при первом использовании, документ закрепляется в том же
> коммите журнала, что и первый батч; время — RFC 3339 UTC с миллисекундами,
> ключ действует в `valid_from ≤ t < valid_until`; JSONL строгий, пустой
> батч и повтор факта внутри батча отклоняются; точка коммита — строка
> индекса, оборванная строка уходит в `quarantine/` и видна в `/health`;
> допуск через форк движка, без частичного допуска; голова журнала =
> SHA-256 байтов индекса; при повторе журнала свежесть не проверяется
> (время получения берётся из квитанции); уверенность хранится в
> движке как промилле 0..1000.
>
> Конфликт, найденный реализацией: окно свежести отклоняет зеркалирование
> старых батчей. Разрешение: свежесть относится к моменту ПОЛУЧЕНИЯ, а не к
> возрасту содержимого. Живой POST от автора проверяется по claimed_at;
> батч из чужого фида проверяется по свежей подписи издателя над головой
> фида и вызовом читателя (nonce) — исходные подписи батчей остаются как
> есть и проверяются на действительность ключа, а не на возраст.

Требования раздела:

- `r_mirror_old_batches` is about `identity`.
- `r_mirror_old_batches` binds as `must`.
- `r_mirror_old_batches` says "a batch of any age is admitted from a peer feed when the publisher signs the feed head together with the reader's fresh challenge; freshness applies to that signature, not to the age of the batch".
- `r_mirror_old_batches` is stated in "implementation finding 2026-09-26".
- `r_mirror_old_batches` is to be checked by "a batch a week old mirrors from a live peer, and the same feed replayed without a fresh challenge is refused".
- `r_static_feed` is about `identity`.
- `r_static_feed` binds as `must`.
- `r_static_feed` says "a feed on dumb static hosting is mirrored under a signed checkpoint of its head that the publisher renews on a schedule; a checkpoint older than the checkpoint window is refused; a live challenge is used whenever the publisher is reachable".
- `r_static_feed` is stated in "verification 2026-09-26: only the home node can attest, which contradicts static nodes being first-class".
- `r_static_feed` says "the checkpoint window is 24 hours by default and set per node".
- `r_static_feed` is to be checked by "a checkpoint one second past the window is refused and one second inside it mirrors".
- `r_static_feed` is to be checked by "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one".
- `r_challenge_stateless` is about `operations`.
- `r_challenge_stateless` binds as `must`.
- `r_challenge_stateless` says "a challenge is a nonce with its expiry authenticated by the node's own key, so issuing one stores nothing; only nonces consumed by a verified feed are remembered until they expire, and a flood of requests denies nobody else".
- `r_challenge_stateless` is stated in "verification 2026-09-26: a global cap turns the memory attack into denial of service for honest mirrors; it replaces the capped table".
- `r_challenge_stateless` is to be checked by "a flood of challenge requests neither grows memory nor stops an honest mirror".

Требования раздела:

- `r_identity_names` is about `identity`.
- `r_identity_names` binds as `must`.
- `r_identity_names` says "users address identities by name; in normal operation no key, fingerprint or signature is shown or asked for".
- `r_identity_names` is stated in "owner 2026-09-26".
- `r_identity_names` says "a name is either a host-like name or user@domain, the form people already use for themselves; the domain, and a host-like name as a whole, are normalised by IDNA UTS 46 (the platform's domainToASCII); the part before the last @ is normalised by the PRECIS UsernameCaseMapped profile of RFC 8265 (width mapping, case mapping, NFC; letters, digits and printable ASCII without spaces); the canonical form is the identity and its Unicode form is how it is shown; one format for people, hosts and agents".
- `r_identity_names` says "a name is refused when normalisation refuses it, when a label mixes letters of more than one script, when a label is longer than 63 or the whole longer than 253 characters, or when a label starts or ends with a hyphen".
- `r_identity_names` says "every door that compares names — pinning, grants, delegation, follows, invitations, books — compares canonical forms through one function".
- `r_identity_names` is to be checked by "a name with a space or a text-direction mark is refused, and names at the label and total length limits are accepted".
- `r_identity_names` says "a name holds at most one @; the part before it is a dot-atom as in email (RFC 5321): no @, no leading or trailing dot and no two dots in a row, so no name can read as one identity while belonging to another domain".
- `r_identity_names` is to be checked by "admin@example.org@evil.example, ada@@example.org and ada.@example.org are refused, so no name reads as an identity of a domain it does not belong to".
- `r_identity_names` is to be checked by "a user part holding any of < > ( ) [ ] : ; , a backslash or a double quote is refused, while one with + or ' is accepted, as email atext allows".
- `r_identity_names` is to be checked by "Node-A, node-a and NODE-A are one identity, and so are a composed and a decomposed accent and a name with a zero-width mark".
- `r_identity_names` is to be checked by "a label mixing Cyrillic and Latin letters is refused, while an all-Cyrillic name is accepted and shown in Cyrillic".
- `r_identity_names` is to be checked by "a grant, a delegation and a follow written with a differently cased or composed name act on the same identity".
- `r_identity_names` is to be checked by "ada@example.org, Ada@Example.ORG and a fullwidth spelling of it are one identity; ada@пример.рф is accepted and shown in Cyrillic; bot.ada@example.org is its delegated agent's name".
- `r_identity_names` is to be checked by "an end-to-end pull between two nodes whose transcript contains no key material".
- `r_keys_automatic` is about `identity`.
- `r_keys_automatic` binds as `must`.
- `r_keys_automatic` says "keys are generated on first run and kept in the OS keychain; an agent gets a short-lived key delegated by its parent identity as a grant".
- `r_keys_automatic` is stated in "owner 2026-09-26".
- `r_keys_automatic` is to be checked by "a fresh install that publishes a signed batch with no manual key step".
- `r_signed_batch` is about `identity`.
- `r_signed_batch` binds as `must`.
- `r_signed_batch` says "a published batch is canonical JSONL plus a manifest; the signature covers the digest together with a context string, so a signature cannot be reused in another protocol".
- `r_signed_batch` is stated in "best practice, Ed25519 with domain separation".
- `r_signed_batch` is to be checked by "a batch with one byte changed is rejected".
- `r_chain` is about `identity`.
- `r_chain` binds as `must`.
- `r_chain` says "every batch of an identity names the digest of its previous batch, so before and after within one identity is proven, not claimed".
- `r_chain` is stated in "best practice, sigchain and transparency logs".
- `r_chain` is to be checked by "a batch inserted into the middle of a chain is rejected".
- `r_chain` is to be checked by "a batch whose prev was rewritten after signing is rejected".
- `r_chain` says "two validly signed batches of one identity that name the same prev are kept as proof of a fork, and every answer over that book says the identity forked".
- `r_chain` is to be checked by "a node given a second signed successor of the same batch keeps both signatures as fork proof and marks every answer over that book".
- `r_admit_by_signer` is about `identity`.
- `r_admit_by_signer` binds as `must`.
- `r_admit_by_signer` says "an admitted fact lands only in the book of the identity that signed it; an unsigned or badly signed batch is not admitted at all".
- `r_admit_by_signer` is stated in "ROFL runtime/admission.ts".
- `r_admit_by_signer` is to be checked by "a batch signed by B that writes into the book of A is refused".
- `r_freshness` is about `identity`.
- `r_freshness` binds as `must`.
- `r_freshness` says "stale means claimed EARLIER than the receipt minus the freshness window; a claimed time later than the receipt plus the allowed skew is refused as future-dated by every door, live, mirrored or sealed, and is never kept as stale".
- `r_freshness` is to be checked by "a live batch dated 301 seconds ahead of its receipt is refused as future-dated, while one dated 301 seconds behind is refused as stale with a request to re-attest".
- `r_freshness` says "a signature whose claimed time is further from the time we received it than the freshness window is stale; a stale batch is not trusted until the publisher re-attests it; a live pull uses a fresh challenge from the reader instead of a clock".
- `r_freshness` is stated in "owner 2026-09-26".
- `r_freshness` is to be checked by "a batch claiming a time outside the window is marked stale and a re-attestation is requested".
- `r_reattest` is about `identity`.
- `r_reattest` binds as `must`.
- `r_reattest` says "a publisher re-attests an old batch by signing the same digest with its current key and time; the content and its original provenance do not change".
- `r_reattest` is stated in "owner 2026-09-26".
- `r_reattest` is to be checked by "a re-attested batch keeps its digest and gains a second, fresh signature".
- `r_rotation` is about `identity`.
- `r_rotation` binds as `must`.
- `r_rotation` says "a key is valid from one moment and invalid from another; rotation is a fact signed by the old key, and the user notices nothing".
- `r_rotation` is stated in "owner 2026-09-26".
- `r_rotation` says "a key's validity is judged at the time its signer claims, and a claimed time later than the receipt plus 300 seconds is refused".
- `r_rotation` is to be checked by "a batch signed after its key's invalid_from is refused, and one dated 301 seconds past its receipt is refused as future-dated".
- `r_rotation` says "claimed times within one identity's chain never go backwards, and once a batch signed by a newer key stands in the chain, no older key appends to it".
- `r_rotation` is to be checked by "after a batch signed by the new key, a batch signed by the rotated key is refused whatever time it claims, and a batch claiming a time earlier than its predecessor is refused".
- `r_rotation` says "the publishing client claims the later of its clock and its previous batch's claimed time, as a hybrid logical clock does, so an honest publisher whose clock steps back keeps publishing".
- `r_rotation` is to be checked by "a publisher whose clock steps back publishes on without a refusal, each batch claiming no earlier than the one before".
- `r_rotation` is to be checked by "a rotation in the middle of a chain is followed without a warning".
- `r_recovery` is about `identity`.
- `r_recovery` binds as `must`.
- `r_recovery` says "an offline recovery key, handed to the user once as a backup code, can revoke and replace a compromised key".
- `r_recovery` is stated in "best practice, recovery codes and pre-rotation".
- `r_recovery` is to be checked by "a stolen current key cannot rotate the identity away from its recovery key".
- `r_recovery` is to be checked by "a thief future-dating a rotation cannot lock out the recovery key".
- `r_no_future_docs` is about `identity`.
- `r_no_future_docs` binds as `must`.
- `r_no_future_docs` says "an identity document or a batch whose claimed time is later than its receipt plus the allowed clock skew is refused, and a document signed by the recovery key is ordered by the chain, never by its claimed time".
- `r_no_future_docs` is stated in "verification 2026-09-26: a rotation dated 2099 by a stolen key was accepted and then the owner's recovery was refused".
- `r_no_future_docs` is to be checked by "an identity document dated past the allowed skew is refused".
- `r_revocation_bound` is about `identity`.
- `r_revocation_bound` binds as `must`.
- `r_revocation_bound` says "after a key is revoked, a batch it signed is accepted only if it stands before the revocation in the chain or was received before the revocation".
- `r_revocation_bound` is stated in "PROTOCOL.md#1.2".
- `r_revocation_bound` is to be checked by "a backdated batch received after revocation is rejected".
- `r_domain_vouch` is about `identity`.
- `r_domain_vouch` binds as `should`.
- `r_domain_vouch` says "optionally, a node whose operator turns it on lets the domain of a user@domain identity vouch for its first key: the domain publishes the identity's first document at https://domain/.well-known/enox/<local part, percent-encoded>, and that answer pins first contact the way an invitation link does; off by default".
- `r_domain_vouch` says "a domain vouches only for names under it, only over HTTPS with a valid certificate and no redirect to another host, and only for first contact: it never replaces a key already pinned, which still changes only by a rotation signed by the key or the recovery key".
- `r_domain_vouch` is stated in "owner 2026-09-27: add domain vouching as an optional variant".
- `r_domain_vouch` is to be checked by "with domain vouching on, a first contact with user@domain pins the key its domain publishes over HTTPS, and with it off the same contact needs an invitation".
- `r_domain_vouch` is to be checked by "a domain vouches for no name outside it, never over plain HTTP or across a redirect to another host, and never replaces an already pinned key".
- `r_domain_vouch` says "the node asks only public DNS names: the domain of user@domain must be a multi-label DNS name, never an IP literal or a single label like localhost; every address it resolves to must be public (not loopback, private, link-local, unique-local, shared or multicast), and the connection goes to the address that was checked, never a fresh resolution".
- `r_domain_vouch` says "domain lookups are bounded: at most a few at a time per node, and each answer, including no answer, is cached for minutes, so first contacts cannot turn the node into a flood or a scanner".
- `r_domain_vouch` is to be checked by "an anonymous first contact as user@127.0.0.1, user@localhost or a user at a name resolving to a private address makes no outbound connection".
- `r_domain_vouch` is to be checked by "a flood of first contacts naming many domains opens a bounded number of domain lookups at a time and repeats none within the cache time".
- `r_domain_vouch` says "an IPv6 address is public only inside global unicast 2000::/3 and outside the IANA special blocks 2001::/23 and 2002::/16 (an allow-list, not a deny-list), so NAT64, 6to4, IPv4-compatible and Teredo forms of an internal IPv4 are never public".
- `r_domain_vouch` is to be checked by "an internal IPv4 written in any IPv6 form, NAT64, 6to4, IPv4-compatible or mapped, is not a public address".
- `r_key_change_loud` is about `identity`.
- `r_key_change_loud` binds as `must`.
- `r_key_change_loud` says "first contact is bootstrapped over HTTPS and pinned; a key that changes without a signed rotation stops the pull and says why".
- `r_key_change_loud` is stated in "best practice, SSH known_hosts and did:web".
- `r_key_change_loud` says "without HTTPS first contact needs an invitation link that carries the key id; the user copies a link and never sees a key; a plain-HTTP first contact without one is refused".
- `r_key_change_loud` is to be checked by "a first contact over plain HTTP is refused without an invitation link and pins with one whose key id matches".
- `r_key_change_loud` says "a node pins an identity it does not know only on its operator's word or a delegation from an identity it already pins; an anonymous write, introduction or pushed feed naming an unknown identity is refused and pins nothing".
- `r_key_change_loud` is to be checked by "an identity nobody vouched for cannot be pinned by writing, introducing or pushing a feed, and the invited pull of the real one still pins".
- `r_key_change_loud` says "a delegation vouches only for a name under its parent, of the form label.parent, the way a DNS zone owns only its subdomains".
- `r_key_change_loud` is to be checked by "a delegation to a name outside the parent's own names pins nothing, and the invited pull of that name's real owner still pins".
- `r_key_change_loud` is to be checked by "a node that swaps its key without rotation is refused with a whynot".
- `r_grants` is about `access`.
- `r_grants` binds as `must`.
- `r_grants` says "access is a signed grant fact naming owner, recipient, scope and expiry; a request is signed by the recipient; there are no sessions and no user table".
- `r_grants` is stated in "owner 2026-09-26".
- `r_grants` is to be checked by "a request signed by an identity with no grant is refused and whynot names the missing grant".
- `r_default_deny` is about `access`.
- `r_default_deny` binds as `must`.
- `r_default_deny` says "nothing leaves a node unless an export rule derives it, and the leak audit runs before signing".
- `r_default_deny` is stated in "owner 2026-09-26".
- `r_default_deny` is to be checked by "a fact with no export rule never appears in a published batch".
- `r_default_deny` is to be checked by "an anonymous caller of every open endpoint learns the node's own name and liveness and nothing about the identities, facts or batches it holds".
- `r_withheld_unguessable` is about `access`.
- `r_withheld_unguessable` binds as `must`.
- `r_withheld_unguessable` says "a withheld batch reveals nothing that confirms a guess of its content: its digest commits to a secret random salt that travels only with the content".
- `r_withheld_unguessable` is stated in "verification 2026-09-26: an anonymous reader confirmed a withheld salary by hashing guesses".
- `r_withheld_unguessable` is to be checked by "a guessed secret cannot be confirmed from a withheld manifest".
- `r_sig_behind_proxy` is about `access`.
- `r_sig_behind_proxy` binds as `must`.
- `r_sig_behind_proxy` says "a signed request verifies behind a TLS-terminating proxy: the node takes the scheme and authority of @target-uri from its configured public base URL, never from the request".
- `r_sig_behind_proxy` is stated in "verification 2026-09-26: @target-uri was built as http plus the Host header".
- `r_sig_behind_proxy` is to be checked by "a request signed for the public https URL verifies at a node listening on plain http behind a proxy".
- `r_encrypt_private` is about `access`.
- `r_encrypt_private` binds as `must`.
- `r_encrypt_private` says "a private batch is encrypted to its recipients with X25519, HKDF and AES-256-GCM, so it can sit on dumb static hosting that cannot read it".
- `r_encrypt_private` is stated in "best practice, age and HPKE".
- `r_encrypt_private` is to be checked by "a static host holding a private batch cannot decrypt it, a recipient can".
- `r_offline_admission` is about `identity`.
- `r_offline_admission` binds as `must`.
- `r_offline_admission` says "freshness is checked only on live channels; a batch arriving through a static host or a sealed envelope is judged by the validity of its key at the claimed time against the reader's freshest identity chain, and a repeat is only a duplicate".
- `r_offline_admission` is stated in "implementation finding 2026-09-26: a recipient opening an envelope after the freshness window got stale".
- `r_offline_admission` is to be checked by "a sealed batch opened a day later is admitted, and one signed by a key revoked before it was sealed is refused".
- `r_mutation_gate` is about `architecture`.
- `r_mutation_gate` binds as `must`.
- `r_mutation_gate` is to be checked by "every test file exits on its own without force-exit, leaving no engine process behind".
- `r_mutation_gate` is to be checked by "a failing mutant shard fails the whole mutant gate".
- `r_mutation_gate` says "before any mutant, the gate runs every named red test on the unmutated tree; a red test that already fails there is a broken baseline and fails the gate, never counting as a kill".
- `r_mutation_gate` is to be checked by "a mutant whose red test already fails on the unmutated tree is reported as a broken baseline, never as killed".
- `r_mutation_gate` is to be checked by "the hermetic suite passes five runs in a row, and a nested failure prints the failing test's own error".
- `r_mutation_gate` says "the mutation harness lives in the repository and runs as a gate: every listed mutant must turn at least one test red, except the ones marked as surviving by design with a reason".
- `r_mutation_gate` is stated in "owner rule: a gate that never said no is an assumption".
- `r_mutation_gate` is to be checked by "the mutation gate fails when a listed mutant survives".
- `r_mutation_gate` is to be checked by "mutant cut: two shards asked cannot hold 120 s of mutants under 45 s each; three are cut, heaviest first, each under it".
- `r_mutation_gate` is to be checked by "mutant cut: a file whose mutants weigh more than the cap is dealt out; one mutant over the cap is named".

> Решения по итогам проверки (2026-09-26): допустимое расхождение часов
> для документов и батчей из будущего равно окну свежести (300 с);
> соль батча — 32 байта base64url, живёт в квитанции и путешествует только
> с содержимым; `count` в скрытом манифесте остаётся видимым (сколько
> фактов, но не какие) — издатель может дополнять батчи; публичный URL задаёт
> только схему и хост, путь берётся из запроса; окно чекпоинта 24 ч,
> статическая копия — анонимный публичный фид.

Kinds of the requirements:

- `r_mirror_old_batches` is of `feature`.
- `r_static_feed` is of `feature`.
- `r_identity_names` is of `feature`.
- `r_keys_automatic` is of `feature`.
- `r_reattest` is of `feature`.
- `r_rotation` is of `feature`.
- `r_recovery` is of `feature`.
- `r_offline_admission` is of `feature`.
- `r_mcp_adapter` is of `feature`.
- `r_grants` is of `feature`.
- `r_encrypt_private` is of `feature`.
- `r_backup` is of `feature`.
- `r_migrate_roflenox` is of `feature`.
- `r_substrate_independent` is of `feature`.
- `r_verify_without_author` is of `feature`.
- `r_revocation_receipt` is of `feature`.
- `r_ask_explain` is of `feature`.
- `r_user_rules` is of `feature`.
- `r_intent_loop` is of `feature`.
- `r_agents_as_identities` is of `feature`.
- `r_follow` is of `feature`.
- `r_local_stdio` is of `feature`.
- `r_semantic_search` is of `feature`.
- `r_uc_observability` is of `feature`.
- `r_foreign_rules_opt_in` is of `security`.
- `r_foreign_rules_opt_in` resists "an author whose book this node holds, who wants its code run here by mirror, by posting, or through a delegate".
- `r_rule_budget` is of `reliability`.
- `r_answer_limits` is of `reliability`.
- `r_import` is of `feature`.
- `r_enox_compat` is of `feature`.
- `r_signed_batch` is of `security`.
- `r_signed_batch` resists "anyone on the path, who alters a batch or reuses its signature in another protocol".
- `r_chain` is of `security`.
- `r_chain` resists "a publisher or a mirror that reorders, drops or rewrites history within one identity".
- `r_admit_by_signer` is of `security`.
- `r_admit_by_signer` resists "any signer, through any admitting op, who wants a fact to land in another identity's book".
- `r_freshness` is of `security`.
- `r_freshness` resists "a replayer holding an old validly signed batch".
- `r_no_future_docs` is of `security`.
- `r_no_future_docs` resists "a signer who dates a document ahead to outlive a later revocation or rotation".
- `r_revocation_bound` is of `security`.
- `r_revocation_bound` resists "the holder of a stolen and since revoked key, who backdates new batches".
- `r_key_change_loud` is of `security`.
- `r_domain_vouch` is of `security`.
- `r_key_change_loud` resists "anyone, including an identity this node already trusts, who wants a name here pinned to a key its owner does not hold".
- `r_domain_vouch` resists "whoever controls the domain's DNS or web server, or the network between nodes, trying to pin a key the user does not hold, and the domain's owner trying to take over an identity already pinned".
- `r_domain_vouch` resists "an anonymous caller who names crafted domains to make the node connect to internal addresses or to flood outbound lookups".
- `r_default_deny` is of `security`.
- `r_default_deny` resists "an anonymous or granted caller of ANY endpoint, who wants to learn what no export rule derives, facts or metadata".
- `r_withheld_unguessable` is of `security`.
- `r_withheld_unguessable` resists "a reader of a withheld manifest who guesses its content".
- `r_challenge_stateless` is of `security`.
- `r_challenge_stateless` resists "a flooder who wants to exhaust memory or deny honest mirrors".
- `r_uri_prefix_stable` is of `reliability`.
- `r_snapshot_is_cache` is of `reliability`.
- `r_executors_off_read_path` is of `reliability`.
- `r_sig_behind_proxy` is of `reliability`.
- `r_bounded_memory` is of `reliability`.
- `r_session_eviction` is of `reliability`.
- `r_batch_write` is of `reliability`.
- `r_no_silent_reset` is of `reliability`.
- `r_engine_crash_recovery` is of `reliability`.
- `r_atomic_write` is of `reliability`.
- `r_derived_rebuildable` is of `reliability`.
- `r_log_is_truth` is of `constraint`.
- `r_zero_deps` is of `constraint`.
- `r_core_without_executors` is of `constraint`.
- `r_minimal_parts` is of `constraint`.
- `r_interface_parity` is of `constraint`.
- `r_mutation_gate` is of `gate`.
- `r_typed` is of `gate`.
- `r_public_url_local` is of `reliability`.
- `r_mcp_oauth` is of `security`.
- `r_oauth_lockout` is of `security`.
- `r_empty_explains` is of `feature`.
- `r_claimed_author` is of `feature`.
- `r_recent_order` is of `feature`.
- `r_search_latency` is of `reliability`.
- `r_stats_bounded` is of `feature`.
- `r_one_fact_id` is of `feature`.
- `r_live_view` is of `feature`.
- `r_edge_context_stays` is of `feature`.
- `r_retract_node` is of `feature`.
- `r_delete_any_perspective` is of `feature`.
- `r_assert_receipt` is of `feature`.
- `r_introspect` is of `feature`.
- `r_query_errors` is of `feature`.
- `r_engine_memory_wall` is of `feature`.
- `r_bounded_reads` is of `feature`.
- `r_tool_list_clean` is of `feature`.
- `r_ask_at_revision` is of `feature`.
- `r_ask_since` is of `feature`.
- `r_admission_order` is of `feature`.
- `r_assert_then_ask` is of `feature`.
- `r_knew_head` is of `feature`.
- `r_one_time` is of `feature`.
- `r_conjunction` is of `feature`.
- `r_owner_rules` is of `security`.
- `r_owner_rules` resists "a session holding the owner's grant that writes a rule which loops, floods the engine, or concludes a built-in predicate (edge, conf, grant, delegate, export, asserted) to fake access, liveness or history".
- `r_session_identity` is of `security`.
- `r_session_identity` resists "a session that claims, in its writes, to be the owner or another session; or a stolen session token used to write as any other session".
- `r_perspective_export` is of `feature`.
- `r_attribute_delete_explains` is of `feature`.
- `r_heap_headroom` is of `reliability`.
- `r_session_no_access_control` is of `security`.
- `r_session_no_access_control` resists "a session, or anyone holding a stolen session token, that publishes a grant, export, delegation, trust or follow to open the owner's facts to a stranger".
- `r_oauth_lockout` resists "a stranger who sends wrong secrets to the authorize page to keep the owner from approving, or forges a forwarded address to spend someone else's allowance".
- `r_mcp_oauth` resists "anyone on the internet who registers a client and lures the owner to approve it, guesses the owner's secret on the authorize page, steals or replays a code or a refresh token, or presents a token minted for another server".
- `r_compat_parity` is of `feature`.
- `r_single_writer` is of `reliability`.
- `r_no_orphan_tests` is of `gate`.
- `r_balanced` is of `gate`.
- `r_relation_primary` is of `model`.
- `r_asserted_by` is of `model`.
- `r_fact_id_derived` is of `model`.
- `r_confidence` is of `model`.
- `r_perspective` is of `model`.
- `r_subscribe` is of `feature`.
- `r_subscribe_access` is of `security`.
- `r_subscribe_access` resists "a reader who keeps a stream open to go on reading a book after its access ended, or to see rows of a book it was never granted".
- `r_view` is of `feature`.
- `r_view_page_safe` is of `security`.
- `r_view_page_safe` resists "someone who lures the operator to a crafted link so that the page sends the operator's token to another host".
- `r_view_link` is of `security`.
- `r_view_link` resists "whoever holds, forges, alters, replays or floods with a view link to read more than its issuer may, longer than it was given for, or on another node".
- `r_one_key_one_identity` is of `security`.
- `r_one_key_one_identity` resists "an identity that lists another's public key as its own so that the other's signatures, requests or links read as its own".
- `r_hook` is of `security`.
- `r_hook` resists "anyone on the internet who posts a made-up delivery to set the node's executors to work".
- `r_library_from_git` is of `feature`.
- `r_code_questions` is of `feature`.
- `r_pods` is of `feature`.

> Решение 2026-09-27 по реальным данным (импорт 22371 сущности, 162245
> фактов): снапшот движка открывается за 74–80 с, повтор журнала — за 15.5 с,
> поэтому снапшоты убираются как лишняя движущаяся часть; допуск форком с
> полным пересчётом стоит около 3.4 с на батч из 2000 фактов — нужен
> инкрементальный пересчёт; rofl-serve (ветка spat-rust, ee6aaac) дважды
> падал с паникой в store.rs на пути форк-на-батч — дефект движка, у узла
> своя защита.

> Решение 2026-09-27 (перепись частей): токен оператора остаётся как
> единственное объявленное исключение из «одного доказательства кто» —
> коннекторы claude.ai не подписывают запросы по RFC 9421. Он действует
> только от имени идентичности узла. Направление: выразить его через
> делегирование — токен выбирает делегированного агента, чей ключ держит
> узел, и исключение исчезает.

## Очередь и приёмка

> Поправка 2026-09-27: при отказе r_relation_primary ведущий утверждал, что
> клиент и узел расходились на U+200B; на деле клиент бросил на BOM (trim его
> срезает), расхождения не было — исполнитель прав. Сама находка (узел
> принимал U+200B и U+202E) была верной.
>
> Приёмка 81647a8 (2026-09-27): crash — оба теста и исходная проба ведущего
> (503 вместо пустого ответа); reopen 200k — 23.4 с при нагрузке 24, но 30.5 с
> при нагрузке выше 40: порог близок к пределу на нагруженной 4-ядерной машине.
>
> Пишет только ведущий. Ранг — порядок работ (меньше — раньше); приёмка —
> после независимой проверки ведущим ревизии, которую исполнитель объявил
> сделанной. Доска `spec/work/board.rofl.md` выводит из этого `next`,
> `in progress` и `awaits review`.

The queue:

- `r_session_eviction` is queued at 45.
- `r_bounded_memory` is queued at 47.
- `r_relation_primary` is queued at 48.
- `r_derived_rebuildable` is queued at 51.
- `r_uri_prefix_stable` is queued at 44.
- `r_engine_crash_recovery` is queued at 10.
- `r_foreign_rules_opt_in` is queued at 20.
- `r_snapshot_is_cache` is queued at 30.
- `r_batch_write` is queued at 40.
- `r_semantic_search` is queued at 50.
- `r_uc_observability` is queued at 60.
- `r_rule_budget` is queued at 5.
- `r_answer_limits` is queued at 6.
- `r_key_change_loud` is queued at 70.
- `r_atomic_write` is queued at 71.
- `r_asserted_by` is queued at 72.
- `r_revocation_receipt` is queued at 73.
- `r_rotation` is queued at 74.
- `r_static_feed` is queued at 75.
- `r_identity_names` is queued at 76.
- `r_default_deny` is queued at 77.
- `r_chain` is queued at 78.
- `r_backup` is queued at 79.
- `r_migrate_roflenox` is queued at 115.
- `r_confidence` is queued at 69.
- `r_enox_compat` is queued at 80.
- `r_no_orphan_tests` is queued at 76.
- `r_freshness` is queued at 77.
- `r_domain_vouch` is queued at 82.
- `r_single_writer` is queued at 83.
- `r_compat_parity` is queued at 84.
- `r_public_url_local` is queued at 85.
- `r_mcp_oauth` is queued at 86.
- `r_oauth_lockout` is queued at 87.
- `r_oauth_lockout` is rejected at "011800fe60f77a80278aa11e95b6c2025700ca4e".
- `r_empty_explains` is queued at 88.
- `r_claimed_author` is queued at 89.
- `r_recent_order` is queued at 90.
- `r_search_latency` is queued at 91.
- `r_stats_bounded` is queued at 92.
- `r_one_fact_id` is queued at 93.
- `r_live_view` is queued at 94.
- `r_edge_context_stays` is queued at 95.
- `r_retract_node` is queued at 96.
- `r_delete_any_perspective` is queued at 97.
- `r_assert_receipt` is queued at 98.
- `r_introspect` is queued at 99.
- `r_query_errors` is queued at 100.
- `r_bounded_reads` is queued at 101.
- `r_tool_list_clean` is queued at 102.
- `r_ask_at_revision` is queued at 103.
- `r_ask_since` is queued at 104.
- `r_admission_order` is queued at 105.
- `r_assert_then_ask` is queued at 106.
- `r_knew_head` is queued at 107.
- `r_one_time` is queued at 108.
- `r_conjunction` is queued at 109.
- `r_owner_rules` is queued at 110.
- `r_session_identity` is queued at 111.
- `r_session_identity` is rejected at "bbf8ba17ec77d293bb095bb0985007d4506c8888".
- `r_perspective_export` is queued at 112.
- `r_attribute_delete_explains` is queued at 113.
- `r_heap_headroom` is queued at 108.
- `r_session_no_access_control` is queued at 114.
- `r_mutation_gate` is queued at 73.
- `r_key_change_loud` is rejected at "a4a880b53bf0dd24e6e071c3a3f509457e7682a3".
- `r_atomic_write` is rejected at "4cc3e06f8ea18e959c23b43e7a052a4cb697e1b1".
- `r_key_change_loud` is rejected at "6bfb1bbf0121614ca309293042adf2231ecc31d1".
- `r_atomic_write` is accepted at "cb8730b753d33b9d28115ad4db650776d2c5a154".
- `r_key_change_loud` is accepted at "2873ca82a93a210e7954cd7dc7e6d9f33d604569".
- `r_asserted_by` is accepted at "47c198a247231c85bf38ef70395a3fb9514f5306".
- `r_confidence` is accepted at "27f4b5e57621eae2ebf937f99d7cf3540c766a1e".
- `r_revocation_receipt` is accepted at "85443bd2b257d98972e1de35b2ad3b5feace3e36".
- `r_static_feed` is accepted at "c42404137f12fcbf7962f8fc936c480bb83f3e13".
- `r_default_deny` is accepted at "a1bb4a0d379138676deab6a7b2bf05915362a5f7".
- `r_chain` is accepted at "68809976741d5ab863ba19d57a9920566d4afa60".
- `r_backup` is accepted at "d8f57a54ae23621d1c63757978d8ee7b69098e18".
- `r_enox_compat` is accepted at "047c616173ff5b28ed1f33cfb24ff4aec1d7febc".
- `r_mutation_gate` is accepted at "3ca019fb84ae9d2aaeea0979e21e86715ec0b8b8".
- `r_rotation` is accepted at "4f7c3617e44a355a89ed563c133438d5e58bd6fe".
- `r_identity_names` is accepted at "2db9e9f9d7518478a277e98369bccc38681654b1".
- `r_single_writer` is rejected at "3b85c6fa439a297cbabe1ac16852031c02a61370".
- `r_freshness` is accepted at "90c44041770a0cd1c0c83595b88f17c9a5e4519c".
- `r_no_orphan_tests` is accepted at "401323a64dfa1c3eea9ab4aea24143fc54818ed7".
- `r_domain_vouch` is accepted at "85a2cfc1bfc3969bc9de6f5c9ab62422faa255dd".
- `r_compat_parity` is accepted at "ee3115b19d3f4ba27322562e9cd579a672aef02e".
- `r_single_writer` is accepted at "cec807b06026af3a07b156b664a6212dcbaba9bd".
- `r_domain_vouch` is rejected at "806c6af8065554dfda58a02fa06d1e7f591fdc32".
- `r_domain_vouch` is rejected at "e63b41e1564229c02ffde8d8463f71ef03984823".
- `r_no_orphan_tests` is rejected at "2db9e9f9d7518478a277e98369bccc38681654b1".
- `r_identity_names` is rejected at "fd7980616c080677b958b90759493edde1012954".
- `r_no_orphan_tests` is rejected at "34572fa77b7e52c361d36c2d705e18285bf84bf2".
- `r_rotation` is rejected at "07e4c49652e4dc5c8277573a363ecbdeecb2ef6d".
- `r_identity_names` is rejected at "3afa102a9be65b5e69fc77ca7da2839d8684ba77".
- `r_enox_compat` is rejected at "63f344e6d8b0cc2c6b578bbd558a2dbaad21e357".
- `r_mutation_gate` is rejected at "b6b67403f2e7a5c645be914d5f45754273e77418".
- `r_identity_names` is rejected at "4800a6841d8476258cb98c07a16cfaf815353c4e".
- `r_rotation` is rejected at "db71b41d7281fe72aae5d4d4302303045a5fb4ce".

Rejected after verification:

- `r_uc_observability` is rejected at "ef2147d2f7ff0e6faa68971239964306da5a4c0d".
- `r_uc_observability` is rejected at "1ab2863c26a2db55074d9d7dbd4a72bcf4f46aa0".
- `r_uc_observability` is accepted at "6f0bfeb26babcdf43d877d105c1a011a8efec47f".
- `r_semantic_search` is rejected at "4170fad256ebfbac06d77bc0fefac9d2fac388d2".
- `r_relation_primary` is rejected at "c7f2ea68049192b5ad4dffb5164ae8ef10fd14a3".

Accepted after verification:

- `r_semantic_search` is accepted at "956f233fabf5c9d044be0bc18962e4fa0c3e15dd".
- `r_relation_primary` is accepted at "d04297a3de2013e18508beb00289d9be6e084164".
- `r_derived_rebuildable` is accepted at "4170fad256ebfbac06d77bc0fefac9d2fac388d2".
- `r_bounded_memory` is accepted at "fe6c2b55716d73ef8889f3d3ae57a74eae083063".
- `r_uri_prefix_stable` is accepted at "8a03765e17e2a44a75ec811bfe911c30e25c16d1".
- `r_session_eviction` is accepted at "4bed1e467dd5b09c5d04ffb0b83aa0fbb9d05056".
- `r_batch_write` is accepted at "f8d14237e81c0e829d003203764242f18727e336".
- `r_foreign_rules_opt_in` is accepted at "092801d551b6840886541f5d5d2249e5c2fae1eb".
- `r_engine_crash_recovery` is accepted at "81647a8c36ae605b2ffc51a449fb870dcf399d29".
- `r_snapshot_is_cache` is accepted at "81647a8c36ae605b2ffc51a449fb870dcf399d29".
- `r_rule_budget` is accepted at "fkts tree verified 2026-09-27, rules.test.ts 3/3 under load 80".
- `r_answer_limits` is accepted at "fkts tree verified 2026-09-27, suite 68/68".
- `r_public_url_local` is accepted at "cc469048fba19185bbf5dd4887aba590cd83e675".
- `r_mcp_oauth` is accepted at "80c11531fe867af06dcac3149f4392d487ec6bd5".
- `r_oauth_lockout` is accepted at "90919f04e155273b0abb638291406340b1d48bb2".
- `r_claimed_author` is accepted at "7492bfda798144fda7282e4bbafa5aeb36c711d9".
- `r_recent_order` is accepted at "1dcc12009d821a4aaffe32d272f5128a71e03fec".
- `r_search_latency` is accepted at "b94815c03e05ce373341269681e3a5672bb6778f".
- `r_stats_bounded` is accepted at "33c9cc5018f71e79599f6cf86188ac80886d62a7".
- `r_empty_explains` is rejected at "8d4df0e50f16fa1e49e689bf532aa3e1276489d4".
- `r_empty_explains` is accepted at "85914c7991c44b87b6ba087d49683bcd9ce9a2ed".
- `r_one_fact_id` is accepted at "807ae9bbc2aeb791517e1dc1545b48d1d6e40f79".
- `r_live_view` is accepted at "131272141dfeddd6a8a21893511166ed4570b4ab".
- `r_edge_context_stays` is accepted at "6828402262c51180879e0b54d6cfb52cd96dc2d3".
- `r_retract_node` is accepted at "1fe1bde79dc193101a568488e5f8f832363f5fac".
- `r_delete_any_perspective` is accepted at "691b41576f63a8e164c49b5d0947fb7a29cf3943".
- `r_assert_receipt` is accepted at "a4ff03709c29b4f698f634ae7041af70caaa4d41".
- `r_introspect` is accepted at "2493dc0de5a52db3c3a7e718182533387a4d3ee9".
- `r_query_errors` is accepted at "263739daf0fc4258d3a6b6ac7093b82cb825f7fc".
- `r_bounded_reads` is accepted at "0670a04ca5f5297ba59d1004c0de8b19c413be03".
- `r_tool_list_clean` is accepted at "259149f0acb8e962b4469dda6a8da6906cd0d8a1".
- `r_ask_at_revision` is accepted at "04d3cc543cb308c15665f94fc437228847ac9129".
- `r_ask_since` is accepted at "f1d51d1178102392bc716c123a704dcb9ff84e52".
- `r_admission_order` is accepted at "8f0ac5b910e3433b8ec5f870e5190cb019899077".
- `r_assert_then_ask` is accepted at "8c99d1358167d2c72b7752ae3098da627efe10e7".
- `r_knew_head` is accepted at "fa587b8cd203623342364d3cd39117a74fbe66d1".
- `r_one_time` is accepted at "976f7b1c712bfd9d91db6cc1a7aa182ef0a3488d".
- `r_conjunction` is accepted at "f02869996dd4d43be58de1ba4022a4d3519af3ca".
- `r_owner_rules` is accepted at "aea8212bb8277f91d91ecc01fdfc8554628cf6ac".
- `r_perspective_export` is accepted at "9c4300b52797cba876969164f1293a30f5029eb9".
- `r_attribute_delete_explains` is accepted at "de7f30329d8983500e268e3c9d3a12703ada001a".
- `r_heap_headroom` is accepted at "6447fbfb7bfbf5660449586c3dc1675e3a708481".
- `r_session_identity` is accepted at "de4bee71e25453a30bbdd04c268bcb518afbdc9e".
- `r_session_no_access_control` is accepted at "87b6f26b38810334702e646cbb9c0b2b992599f6".

> Решение 2026-09-27 по замерам на 200000 фактах: rofl-serve пересчитывает
> все выведенные факты при каждом evaluate (Eval::run → clear_derived), форк
> копирует весь мир. Поэтому, пока в движке нет инкрементального пересчёта:
> (A) допуск не пересчитывает — загрузка без форка, пересчёт лениво при
> первом чтении; (B) «последнее утверждение побеждает» делается при допуске
> через retract прежней строки, журнал хранит всё; (C) сроки грантов и
> делегирования сравниваются с часами в момент решения, whynot отказа —
> по-прежнему текст движка; (D) представление Enox поддерживается
> инкрементально. Пользовательские правила остаются в rofl. Как только в
> движке появится инкрементальный evaluate, системная логика возвращается в
> правила: это обход ограничения, а не принцип. Паника rofl-serve в
> store.rs:985 воспроизводится на синтетике примерно в одном прогоне из трёх
> (fkts/scripts/engine-panic-repro.ts, docs/engine-panic.md).

### Находки по хостам 2026-09-26 (данные для r_uc_observability)

> Найдены ведущим вручную при инвентаризации парка. Имена хостов нейтральные.
> Каждая находка — какие факты хост публикует о себе и какой инвариант они
> нарушают. Приёмка r_uc_observability: правила над фидами этих фактов
> находят все четыре, `why` объясняет каждую, а хост с молчащим фидом даёт
> unknown, а не «всё в порядке».
>
> 1. proxy-host — демон вне юнита. Факты: юнит `vpn-userspace@wg0` enabled
>    = true, active = false; процесс `wg-userspace` запущен, его cgroup —
>    пользовательская сессия, а не system.slice. Инвариант: работающий
>    демон принадлежит включённому и активному юниту, иначе он не переживёт
>    перезагрузку.
> 2. proxy-host — противоречивая настройка ядра. Факты: файл
>    `60-cloud-network.conf` задаёт `net.ipv4.ip_forward` = 0, файл
>    `99-sysctl.conf` задаёт 1; действующее значение 1. Инвариант: файлы
>    настроек не противоречат друг другу по одному ключу (иначе итог
>    зависит от порядка применения).
> 3. old-node-host — цикл падений. Факты: контейнер `node-app` перезапущен
>    592 раза за 14 дней, все 592 — убийства по нехватке памяти (OOM).
>    Инвариант: не больше 3 перезапусков в сутки.
> 4. dev-host — прод-нагрузка на хосте разработки. Факты: роль хоста `dev`;
>    на нём работает под в пространстве имён `x-prod` с меткой окружения
>    `prod`. Инвариант: прод-нагрузка работает только на хостах с ролью
>    `prod`.
>
> Контроль: чистый хост `clean-host` с теми же видами фактов без нарушений
> не даёт ни одной находки.

## Проверки

> Проверки, которые реально есть: тесты `personal-node` на `origin/master` и тесты `fkts/test`, привязанные по точному совпадению названия с `is to be checked by`. Проверка головы журнала в снапшоте — фильтр-оптимизация, не защита: её перекрывает сверка набора батчей (мутант M6 выживает).
> Проверка без файла — тоже находка.

The checks that exist:

- "a node whose imported ids sit under another URI prefix says so at startup" guards `r_uri_prefix_stable`.
- "a node whose imported ids sit under another URI prefix says so at startup" lives in "fkts/test/import.test.ts".
- "a requirement with an unknown kind fails typing" guards `r_typed`.
- "a requirement with an unknown kind fails typing" lives in "spec/check.test.mjs".
- "flipping features to security past 3/2 fails balance" guards `r_balanced`.
- "flipping features to security past 3/2 fails balance" lives in "spec/check.test.mjs".
- "killing the engine during an admission leaves the log consistent, refuses that batch, and the node answers after it rebuilds" guards `r_engine_crash_recovery`.
- "killing the engine during an admission leaves the log consistent, refuses that batch, and the node answers after it rebuilds" lives in "fkts/test/durability.test.ts".
- "killing the engine during an ask never yields a plain answer: the asker gets an error or unknown, and the next ask is answered" guards `r_engine_crash_recovery`.
- "killing the engine during an ask never yields a plain answer: the asker gets an error or unknown, and the next ask is answered" lives in "fkts/test/durability.test.ts".
- "a batch of 2000 facts is admitted within one second with 200000 facts held" guards `r_batch_write`.
- "a batch of 2000 facts is admitted within one second with 200000 facts held" lives in "fkts/test/perf/write.test.ts".
- "a rule published by alice derives facts in her book from bob's granted facts, and cannot conclude into bob's book" guards `r_user_rules`.
- "a rule published by alice derives facts in her book from bob's granted facts, and cannot conclude into bob's book" lives in "fkts/test/rules.test.ts".
- "a mirrored rule does not run until the reader trusts its author for rules, and then it does" guards `r_foreign_rules_opt_in`.
- "a mirrored rule does not run until the reader trusts its author for rules, and then it does" lives in "fkts/test/rules.test.ts".
- "an unbounded rule yields unknown with its budget named, and another identity's batch is admitted meanwhile without delay" guards `r_rule_budget`.
- "an unbounded rule yields unknown with its budget named, and another identity's batch is admitted meanwhile without delay" lives in "fkts/test/rules.test.ts".
- "an answer longer than the limit is marked cut and the rest is fetched page by page to the same total" guards `r_answer_limits`.
- "an answer longer than the limit is marked cut and the rest is fetched page by page to the same total" lives in "fkts/test/limits.test.ts".
- "a sub-agent is refused as soon as any identity above it in the delegation chain is" guards `r_agents_as_identities`.
- "a sub-agent is refused as soon as any identity above it in the delegation chain is" lives in "fkts/test/agents.test.ts".
- "a follower converges to the publisher's head after new batches without a manual pull" guards `r_follow`.
- "a follower converges to the publisher's head after new batches without a manual pull" lives in "fkts/test/follow.test.ts".
- "an Enox read right after a write answers within one second with 200000 facts held" guards `r_enox_compat`.
- "an Enox read right after a write answers within one second with 200000 facts held" lives in "fkts/test/perf/write.test.ts".
- "a node holding 200000 facts reopens from its log within 30 seconds" guards `r_snapshot_is_cache`.
- "a node holding 200000 facts reopens from its log within 30 seconds" lives in "fkts/test/perf/reopen.test.ts".
- "an MCP client lists the tools, asserts a fact, and asks it back with why, all under the node's access rules" guards `r_mcp_adapter`.
- "an MCP client lists the tools, asserts a fact, and asks it back with why, all under the node's access rules" lives in "fkts/test/mcp.test.ts".
- "why names the facts and the rule an answer stands on, and whynot names the missing premise" guards `r_ask_explain`.
- "why names the facts and the rule an answer stands on, and whynot names the missing premise" lives in "fkts/test/rules.test.ts".
- "an intent derived by a rule is answered by an executor and why of the result reaches the rule" guards `r_intent_loop`.
- "an intent derived by a rule is answered by an executor and why of the result reaches the rule" lives in "fkts/test/executor.test.ts".
- "a delegated agent key publishes until its expiry and is refused after it" guards `r_agents_as_identities`.
- "a delegated agent key publishes until its expiry and is refused after it" lives in "fkts/test/agents.test.ts".
- "the same data directory answers the same over stdio and over HTTP" guards `r_local_stdio`.
- "the same data directory answers the same over stdio and over HTTP" lives in "fkts/test/stdio.test.ts".
- "importing an Enox snapshot twice gives the same log head and every imported assertion answers by ask with its original author" guards `r_import`.
- "importing an Enox snapshot twice gives the same log head and every imported assertion answers by ask with its original author" lives in "fkts/test/import.test.ts".
- "the tool calls an Enox client made on 2026-09-26 run unchanged against a node and get answers of the same shape" guards `r_enox_compat`.
- "the tool calls an Enox client made on 2026-09-26 run unchanged against a node and get answers of the same shape" lives in "fkts/test/enox.test.ts".
- "a census of the source finds no second store, queue, wire format or proof of who" guards `r_minimal_parts`.
- "a census of the source finds no second store, queue, wire format or proof of who" lives in "fkts/test/census.test.ts".
- "every operation in the table is reachable with the same name and schema over MCP, CLI and HTTP, and nothing outside the table is" guards `r_interface_parity`.
- "every operation in the table is reachable with the same name and schema over MCP, CLI and HTTP, and nothing outside the table is" lives in "fkts/test/parity.test.ts".
- "re-asserting a fact with a new confidence leaves exactly one confidence for that identity, the latest" guards `r_confidence`.
- "re-asserting a fact with a new confidence leaves exactly one confidence for that identity, the latest" lives in "fkts/test/model.test.ts".
- "a question restricted to one perspective sees only the facts asserted under it" guards `r_perspective`.
- "a question restricted to one perspective sees only the facts asserted under it" lives in "fkts/test/model.test.ts".
- "a committed log file that cannot be read stops the node instead of an empty start" guards `r_no_silent_reset`.
- "a committed log file that cannot be read stops the node instead of an empty start" lives in "fkts/test/durability.test.ts".
- "a node rebuilt from its latest backup answers every question the same as the node up to that backup" guards `r_backup`.
- "a node rebuilt from its latest backup answers every question the same as the node up to that backup" lives in "fkts/test/durability.test.ts".
- "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one" guards `r_substrate_independent`.
- "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one" lives in "fkts/test/freshness.test.ts".
- "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one" guards `r_verify_without_author`.
- "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one" lives in "fkts/test/freshness.test.ts".
- "an ask answers within one second while an executor saturates its CPU budget" guards `r_executors_off_read_path`.
- "an ask answers within one second while an executor saturates its CPU budget" lives in "fkts/test/executor.test.ts".
- "a flood of challenge requests neither grows memory nor stops an honest mirror" guards `r_challenge_stateless`.
- "a flood of challenge requests neither grows memory nor stops an honest mirror" lives in "fkts/test/freshness.test.ts".
- "a batch a week old mirrors from a live peer, and the same feed replayed without a fresh challenge is refused" guards `r_mirror_old_batches`.
- "a batch a week old mirrors from a live peer, and the same feed replayed without a fresh challenge is refused" lives in "fkts/test/freshness.test.ts".
- "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one" guards `r_static_feed`.
- "a feed copied to a static directory mirrors under a fresh checkpoint and is refused under an expired one" lives in "fkts/test/freshness.test.ts".
- "a fresh install that publishes a signed batch with no manual key step" guards `r_keys_automatic`.
- "a fresh install that publishes a signed batch with no manual key step" lives in "fkts/test/keys.test.ts".
- "a re-attested batch keeps its digest and gains a second, fresh signature" guards `r_reattest`.
- "a re-attested batch keeps its digest and gains a second, fresh signature" lives in "fkts/test/freshness.test.ts".
- "a rotation in the middle of a chain is followed without a warning" guards `r_rotation`.
- "a rotation in the middle of a chain is followed without a warning" lives in "fkts/test/keys.test.ts".
- "a stolen current key cannot rotate the identity away from its recovery key" guards `r_recovery`.
- "a stolen current key cannot rotate the identity away from its recovery key" lives in "fkts/test/keys.test.ts".
- "a thief future-dating a rotation cannot lock out the recovery key" guards `r_recovery`.
- "a thief future-dating a rotation cannot lock out the recovery key" lives in "fkts/test/keys.test.ts".
- "an identity document dated past the allowed skew is refused" guards `r_no_future_docs`.
- "an identity document dated past the allowed skew is refused" lives in "fkts/test/keys.test.ts".
- "a backdated batch received after revocation is rejected" guards `r_revocation_bound`.
- "a backdated batch received after revocation is rejected" lives in "fkts/test/keys.test.ts".
- "a node that swaps its key without rotation is refused with a whynot" guards `r_key_change_loud`.
- "a node that swaps its key without rotation is refused with a whynot" lives in "fkts/test/keys.test.ts".
- "a request signed by an identity with no grant is refused and whynot names the missing grant" guards `r_grants`.
- "a request signed by an identity with no grant is refused and whynot names the missing grant" lives in "fkts/test/access.test.ts".
- "a fact with no export rule never appears in a published batch" guards `r_default_deny`.
- "a fact with no export rule never appears in a published batch" lives in "fkts/test/access.test.ts".
- "a guessed secret cannot be confirmed from a withheld manifest" guards `r_withheld_unguessable`.
- "a guessed secret cannot be confirmed from a withheld manifest" lives in "fkts/test/access.test.ts".
- "a request signed for the public https URL verifies at a node listening on plain http behind a proxy" guards `r_sig_behind_proxy`.
- "a request signed for the public https URL verifies at a node listening on plain http behind a proxy" lives in "fkts/test/access.test.ts".
- "a static host holding a private batch cannot decrypt it, a recipient can" guards `r_encrypt_private`.
- "a static host holding a private batch cannot decrypt it, a recipient can" lives in "fkts/test/private.test.ts".
- "a sealed batch opened a day later is admitted, and one signed by a key revoked before it was sealed is refused" guards `r_offline_admission`.
- "a sealed batch opened a day later is admitted, and one signed by a key revoked before it was sealed is refused" lives in "fkts/test/private.test.ts".
- "the mutation gate fails when a listed mutant survives" guards `r_mutation_gate`.
- "the mutation gate fails when a listed mutant survives" lives in "fkts/test/gate.test.ts".
- "fact_id equals SHA-256 of the RFC 8785 serialisation of [source, relation, target] for a fixed vector" guards `r_fact_id_derived`.
- "fact_id equals SHA-256 of the RFC 8785 serialisation of [source, relation, target] for a fixed vector" lives in "fkts/test/canonical.test.ts".
- "delete everything except the log, restart, and every ask returns the same answers" guards `r_log_is_truth`.
- "delete everything except the log, restart, and every ask returns the same answers" lives in "fkts/test/durability.test.ts".
- "package.json declares one dependency, the ROFL engine" guards `r_zero_deps`.
- "package.json declares one dependency, the ROFL engine" lives in "fkts/test/hermetic.test.ts".
- "the full test suite passes with no network and no model files" guards `r_core_without_executors`.
- "the full test suite passes with no network and no model files" lives in "fkts/test/hermetic5/hermetic5.test.ts".
- "an end-to-end pull between two nodes whose transcript contains no key material" guards `r_identity_names`.
- "an end-to-end pull between two nodes whose transcript contains no key material" lives in "fkts/test/federation.test.ts".
- "a batch with one byte changed is rejected" guards `r_signed_batch`.
- "a batch with one byte changed is rejected" lives in "fkts/test/admission.test.ts".
- "a batch inserted into the middle of a chain is rejected" guards `r_chain`.
- "a batch inserted into the middle of a chain is rejected" lives in "fkts/test/admission.test.ts".
- "a batch whose prev was rewritten after signing is rejected" guards `r_chain`.
- "a batch whose prev was rewritten after signing is rejected" lives in "fkts/test/admission.test.ts".
- "a batch signed by B that writes into the book of A is refused" guards `r_admit_by_signer`.
- "a batch signed by B that writes into the book of A is refused" lives in "fkts/test/admission.test.ts".
- "a batch claiming a time outside the window is marked stale and a re-attestation is requested" guards `r_freshness`.
- "a batch claiming a time outside the window is marked stale and a re-attestation is requested" lives in "fkts/test/admission.test.ts".
- "auth: missing/wrong token -> 401, revoked -> 410, expired -> 410" guards `r_revocation_receipt`.
- "auth: missing/wrong token -> 401, revoked -> 410, expired -> 410" lives in "personal-node/src/shares/shares.test.ts".
- "manifest paths 410 once a share is revoked, including an unknown subpath" guards `r_revocation_receipt`.
- "manifest paths 410 once a share is revoked, including an unknown subpath" lives in "personal-node/src/shares/shares.test.ts".
- "a batch line that is not a relation between two entities is refused" guards `r_relation_primary`.
- "a batch line that is not a relation between two entities is refused" lives in "fkts/test/admission.test.ts".
- "a name made only of invisible or text-direction characters is refused, the same way by the client and the node" guards `r_relation_primary`.
- "a name made only of invisible or text-direction characters is refused, the same way by the client and the node" lives in "fkts/test/admission.test.ts".
- "every admitted fact reads back asserted by the identity that signed its batch, whatever the batch claims" guards `r_asserted_by`.
- "every admitted fact reads back asserted by the identity that signed its batch, whatever the batch claims" lives in "fkts/test/enox.test.ts".
- "each control fact retired at confidence 0 stops acting: a retired grant reads nothing, a retired delegation vouches for nobody and stops its agent, a retired rule derives nothing, a retired export publishes nothing" guards `r_confidence`.
- "each control fact retired at confidence 0 stops acting: a retired grant reads nothing, a retired delegation vouches for nobody and stops its agent, a retired rule derives nothing, a retired export publishes nothing" lives in "fkts/test/model.test.ts".
- "a node killed at each write step reopens with the whole batch or none of it" guards `r_atomic_write`.
- "a node killed at each write step reopens with the whole batch or none of it" lives in "fkts/test/durability.test.ts".
- "a backup killed between any two of its steps leaves a readable backup at the latest path" guards `r_atomic_write`.
- "a backup killed between any two of its steps leaves a readable backup at the latest path" lives in "fkts/test/durability.test.ts".
- "a meaning search returns a fact after the embedder answers its intent, and the core answers the same with the embedder absent" guards `r_derived_rebuildable`.
- "a meaning search returns a fact after the embedder answers its intent, and the core answers the same with the embedder absent" lives in "fkts/test/search.test.ts".
- "a node holding 200000 facts stays under 1.5 GB of resident memory while idle" guards `r_bounded_memory`.
- "a node holding 200000 facts stays under 1.5 GB of resident memory while idle" lives in "fkts/test/perf/memory.test.ts".
- "the MCP endpoint issues no session id and keeps no state per client" guards `r_session_eviction`.
- "the MCP endpoint issues no session id and keeps no state per client" lives in "fkts/test/mcp.test.ts".
- "a revoked grant answers 410 on the next read, while facts read before the revocation still verify against their batch digest" guards `r_revocation_receipt`.
- "a revoked grant answers 410 on the next read, while facts read before the revocation still verify against their batch digest" lives in "fkts/test/access.test.ts".
- "a meaning search returns a fact after the embedder answers its intent, and the core answers the same with the embedder absent" guards `r_semantic_search`.
- "a meaning search returns a fact after the embedder answers its intent, and the core answers the same with the embedder absent" lives in "fkts/test/search.test.ts".
- "a meaning search finds a fact that shares none of the query's words" guards `r_semantic_search`.
- "a meaning search finds a fact that shares none of the query's words" lives in "fkts/executors/embedder/test/meaning.test.ts".
- "a search the operator asks is never published by a wildcard export" guards `r_semantic_search`.
- "a search the operator asks is never published by a wildcard export" lives in "fkts/test/search.test.ts".
- "rules over host feeds rediscover the four host findings of 2026-09-26 and explain each with why" guards `r_uc_observability`.
- "rules over host feeds rediscover the four host findings of 2026-09-26 and explain each with why" lives in "fkts/test/observability.test.ts".
- "a fleet rule written once covers every followed host, including a host followed after the rule was written" guards `r_uc_observability`.
- "a fleet rule written once covers every followed host, including a host followed after the rule was written" lives in "fkts/test/observability.test.ts".
- "a followed feed that no rule reads is reported as unknown, never as all-clear" guards `r_uc_observability`.
- "a followed feed that no rule reads is reported as unknown, never as all-clear" lives in "fkts/test/observability.test.ts".
- "a follow retired with confidence 0 stops every rule ranging over that host's book" guards `r_uc_observability`.
- "a follow retired with confidence 0 stops every rule ranging over that host's book" lives in "fkts/test/observability.test.ts".
- "a first contact over plain HTTP is refused without an invitation link and pins with one whose key id matches" guards `r_key_change_loud`.
- "a first contact over plain HTTP is refused without an invitation link and pins with one whose key id matches" lives in "fkts/test/keys.test.ts".
- "an identity nobody vouched for cannot be pinned by writing, introducing or pushing a feed, and the invited pull of the real one still pins" guards `r_key_change_loud`.
- "an identity nobody vouched for cannot be pinned by writing, introducing or pushing a feed, and the invited pull of the real one still pins" lives in "fkts/test/keys.test.ts".
- "a delegation to a name outside the parent's own names pins nothing, and the invited pull of that name's real owner still pins" guards `r_key_change_loud`.
- "a delegation to a name outside the parent's own names pins nothing, and the invited pull of that name's real owner still pins" lives in "fkts/test/keys.test.ts".
- "RFC 8785 appendix B: number serialisation vectors" guards `r_signed_batch`.
- "RFC 8785 appendix B: number serialisation vectors" lives in "fkts/test/canonical.test.ts".
- "RFC 8785 section 3.2.2: the example object canonicalises exactly" guards `r_signed_batch`.
- "RFC 8785 section 3.2.2: the example object canonicalises exactly" lives in "fkts/test/canonical.test.ts".
- "RFC 8785 section 3.2.3: members sort by UTF-16 code units" guards `r_signed_batch`.
- "RFC 8785 section 3.2.3: members sort by UTF-16 code units" lives in "fkts/test/canonical.test.ts".
- "batch digest is SHA-256 of the salt followed by the JSONL bytes" guards `r_signed_batch`.
- "batch digest is SHA-256 of the salt followed by the JSONL bytes" lives in "fkts/test/canonical.test.ts".
- "a batch whose JSONL is not canonical is refused, naming the line" guards `r_signed_batch`.
- "a batch whose JSONL is not canonical is refused, naming the line" lives in "fkts/test/admission.test.ts".
- "createAssertion requires asserted_by: a batch with no identity or signature is not admitted" guards `r_admit_by_signer`.
- "createAssertion requires asserted_by: a batch with no identity or signature is not admitted" lives in "fkts/test/admission.test.ts".
- "negation over an ungranted book is no oracle" guards `r_default_deny`.
- "negation over an ungranted book is no oracle" lives in "fkts/test/rules.test.ts".
- "a key file that is not the identity the log knows stops the node" guards `r_key_change_loud`.
- "a key file that is not the identity the log knows stops the node" lives in "fkts/test/durability.test.ts".
- "a checkpoint one second past the window is refused and one second inside it mirrors" guards `r_static_feed`.
- "a checkpoint one second past the window is refused and one second inside it mirrors" lives in "fkts/test/freshness.test.ts".
- "an anonymous caller of every open endpoint learns the node's own name and liveness and nothing about the identities, facts or batches it holds" guards `r_default_deny`.
- "an anonymous caller of every open endpoint learns the node's own name and liveness and nothing about the identities, facts or batches it holds" lives in "fkts/test/access.test.ts".
- "a node given a second signed successor of the same batch keeps both signatures as fork proof and marks every answer over that book" guards `r_chain`.
- "a node given a second signed successor of the same batch keeps both signatures as fork proof and marks every answer over that book" lives in "fkts/test/admission.test.ts".
- "a backup syncs every file and directory it holds before it becomes the latest" guards `r_backup`.
- "a backup syncs every file and directory it holds before it becomes the latest" lives in "fkts/test/durability.test.ts".
- "an old node migrates into a fresh FKTS node: every batch signed again, the same facts under the new names, sessions renamed with their grants, the old directory untouched" guards `r_migrate_roflenox`.
- "an old node migrates into a fresh FKTS node: every batch signed again, the same facts under the new names, sessions renamed with their grants, the old directory untouched" lives in "fkts/test/migrate.test.ts".
- "a migration that meets a batch it cannot sign again writes nothing" guards `r_migrate_roflenox`.
- "a migration that meets a batch it cannot sign again writes nothing" lives in "fkts/test/migrate.test.ts".
- "an agent label given to an Enox write reads back as claimed_by next to the signing identity, and a forged label changes nothing but claimed_by" guards `r_enox_compat`.
- "an agent label given to an Enox write reads back as claimed_by next to the signing identity, and a forged label changes nothing but claimed_by" lives in "fkts/test/enox.test.ts".
- "a claimed label holding brackets, a newline or 5000 characters can neither forge a signer nor add a line to a text view" guards `r_enox_compat`.
- "a claimed label holding brackets, a newline or 5000 characters can neither forge a signer nor add a line to a text view" lives in "fkts/test/enox.test.ts".
- "every test file exits on its own without force-exit, leaving no engine process behind" guards `r_mutation_gate`.
- "every test file exits on its own without force-exit, leaving no engine process behind" lives in "fkts/test/hermetic5/hermetic5.test.ts".
- "a failing mutant shard fails the whole mutant gate" guards `r_mutation_gate`.
- "a failing mutant shard fails the whole mutant gate" lives in "fkts/test/gate.test.ts".
- "a mutant whose red test already fails on the unmutated tree is reported as a broken baseline, never as killed" guards `r_mutation_gate`.
- "a mutant whose red test already fails on the unmutated tree is reported as a broken baseline, never as killed" lives in "fkts/test/gate.test.ts".
- "the hermetic suite passes five runs in a row, and a nested failure prints the failing test's own error" guards `r_mutation_gate`.
- "the hermetic suite passes five runs in a row, and a nested failure prints the failing test's own error" lives in "fkts/test/hermetic5/hermetic5.test.ts".
- "a batch signed after its key's invalid_from is refused, and one dated 301 seconds past its receipt is refused as future-dated" guards `r_rotation`.
- "a batch signed after its key's invalid_from is refused, and one dated 301 seconds past its receipt is refused as future-dated" lives in "fkts/test/keys.test.ts".
- "after a batch signed by the new key, a batch signed by the rotated key is refused whatever time it claims, and a batch claiming a time earlier than its predecessor is refused" guards `r_rotation`.
- "after a batch signed by the new key, a batch signed by the rotated key is refused whatever time it claims, and a batch claiming a time earlier than its predecessor is refused" lives in "fkts/test/keys.test.ts".
- "a publisher whose clock steps back publishes on without a refusal, each batch claiming no earlier than the one before" guards `r_rotation`.
- "a publisher whose clock steps back publishes on without a refusal, each batch claiming no earlier than the one before" lives in "fkts/test/keys.test.ts".
- "a node killed at each point of a later batch restarts with it or at the previous head" guards `r_atomic_write`.
- "a node killed at each point of a later batch restarts with it or at the previous head" lives in "fkts/test/durability.test.ts".
- "two nodes: publish on A, mirror into B, identical ask answers; mirrored batches keep their original signer's book on B" guards `r_follow`.
- "two nodes: publish on A, mirror into B, identical ask answers; mirrored batches keep their original signer's book on B" lives in "fkts/test/federation.test.ts".
- "ROFL_DIR is set for this test run" guards `r_typed`.
- "ROFL_DIR is set for this test run" lives in "spec/check.test.mjs".
- "without ROFL_DIR the gate fails and says where to point it" guards `r_typed`.
- "without ROFL_DIR the gate fails and says where to point it" lives in "spec/check.test.mjs".
- "the real spec passes" guards `r_typed`.
- "the real spec passes" lives in "spec/check.test.mjs".
- "a status question the spec cannot answer fails, not counted" guards `r_typed`.
- "a status question the spec cannot answer fails, not counted" lives in "spec/check.test.mjs".
- "a REPL that answers empty to everything is not trusted" guards `r_typed`.
- "a REPL that answers empty to everything is not trusted" lives in "spec/check.test.mjs".
- "a sentence the reader cannot parse fails the reader" guards `r_typed`.
- "a sentence the reader cannot parse fails the reader" lives in "spec/check.test.mjs".
- "a requirement with its `is of` line removed fails typing, in ROFL and textually" guards `r_typed`.
- "a requirement with its `is of` line removed fails typing, in ROFL and textually" lives in "spec/check.test.mjs".
- "flipping security to features below 2/3 fails balance" guards `r_balanced`.
- "flipping security to features below 2/3 fails balance" lives in "spec/check.test.mjs".
- "an empty kind fails balance" guards `r_balanced`.
- "an empty kind fails balance" lives in "spec/check.test.mjs".
- "a guard naming a test that does not exist fails links" guards `r_no_orphan_tests`.
- "a guard naming a test that does not exist fails links" lives in "spec/check.test.mjs".
- "a guard with no `lives in` fact fails links" guards `r_no_orphan_tests`.
- "a guard with no `lives in` fact fails links" lives in "spec/check.test.mjs".
- "a name with a space or a text-direction mark is refused, and names at the label and total length limits are accepted" guards `r_identity_names`.
- "a name with a space or a text-direction mark is refused, and names at the label and total length limits are accepted" lives in "fkts/test/keys.test.ts".
- "admin@example.org@evil.example, ada@@example.org and ada.@example.org are refused, so no name reads as an identity of a domain it does not belong to" guards `r_identity_names`.
- "admin@example.org@evil.example, ada@@example.org and ada.@example.org are refused, so no name reads as an identity of a domain it does not belong to" lives in "fkts/test/keys.test.ts".
- "a user part holding any of < > ( ) [ ] : ; , a backslash or a double quote is refused, while one with + or ' is accepted, as email atext allows" guards `r_identity_names`.
- "a user part holding any of < > ( ) [ ] : ; , a backslash or a double quote is refused, while one with + or ' is accepted, as email atext allows" lives in "fkts/test/keys.test.ts".
- "Node-A, node-a and NODE-A are one identity, and so are a composed and a decomposed accent and a name with a zero-width mark" guards `r_identity_names`.
- "Node-A, node-a and NODE-A are one identity, and so are a composed and a decomposed accent and a name with a zero-width mark" lives in "fkts/test/keys.test.ts".
- "a label mixing Cyrillic and Latin letters is refused, while an all-Cyrillic name is accepted and shown in Cyrillic" guards `r_identity_names`.
- "a label mixing Cyrillic and Latin letters is refused, while an all-Cyrillic name is accepted and shown in Cyrillic" lives in "fkts/test/keys.test.ts".
- "a grant, a delegation and a follow written with a differently cased or composed name act on the same identity" guards `r_identity_names`.
- "a grant, a delegation and a follow written with a differently cased or composed name act on the same identity" lives in "fkts/test/keys.test.ts".
- "ada@example.org, Ada@Example.ORG and a fullwidth spelling of it are one identity; ada@пример.рф is accepted and shown in Cyrillic; bot.ada@example.org is its delegated agent's name" guards `r_identity_names`.
- "ada@example.org, Ada@Example.ORG and a fullwidth spelling of it are one identity; ada@пример.рф is accepted and shown in Cyrillic; bot.ada@example.org is its delegated agent's name" lives in "fkts/test/keys.test.ts".
- "a live batch dated 301 seconds ahead of its receipt is refused as future-dated, while one dated 301 seconds behind is refused as stale with a request to re-attest" guards `r_freshness`.
- "a live batch dated 301 seconds ahead of its receipt is refused as future-dated, while one dated 301 seconds behind is refused as stale with a request to re-attest" lives in "fkts/test/admission.test.ts".
- "a test that guards no requirement fails the spec gate, and linking it passes" guards `r_no_orphan_tests`.
- "a test that guards no requirement fails the spec gate, and linking it passes" lives in "spec/check.test.mjs".
- "a test the scanner cannot read, or one the runner lists and the scanner does not, fails the spec gate" guards `r_no_orphan_tests`.
- "a test the scanner cannot read, or one the runner lists and the scanner does not, fails the spec gate" lives in "spec/check.test.mjs".
- "an accepted requirement whose checks guard no existing test fails the spec gate" guards `r_no_orphan_tests`.
- "an accepted requirement whose checks guard no existing test fails the spec gate" lives in "spec/check.test.mjs".
- "a test that matches a planned check of an accepted requirement but has no guards line is an orphan, and an accepted requirement with one unguarded planned check fails the spec gate" guards `r_no_orphan_tests`.
- "a test that matches a planned check of an accepted requirement but has no guards line is an orphan, and an accepted requirement with one unguarded planned check fails the spec gate" lives in "spec/check.test.mjs".
- "with domain vouching on, a first contact with user@domain pins the key its domain publishes over HTTPS, and with it off the same contact needs an invitation" guards `r_domain_vouch`.
- "with domain vouching on, a first contact with user@domain pins the key its domain publishes over HTTPS, and with it off the same contact needs an invitation" lives in "fkts/test/domain.test.ts".
- "a domain vouches for no name outside it, never over plain HTTP or across a redirect to another host, and never replaces an already pinned key" guards `r_domain_vouch`.
- "a domain vouches for no name outside it, never over plain HTTP or across a redirect to another host, and never replaces an already pinned key" lives in "fkts/test/domain.test.ts".
- "an anonymous first contact as user@127.0.0.1, user@localhost or a user at a name resolving to a private address makes no outbound connection" guards `r_domain_vouch`.
- "an anonymous first contact as user@127.0.0.1, user@localhost or a user at a name resolving to a private address makes no outbound connection" lives in "fkts/test/domain.test.ts".
- "a flood of first contacts naming many domains opens a bounded number of domain lookups at a time and repeats none within the cache time" guards `r_domain_vouch`.
- "a flood of first contacts naming many domains opens a bounded number of domain lookups at a time and repeats none within the cache time" lives in "fkts/test/domain.test.ts".
- "an internal IPv4 written in any IPv6 form, NAT64, 6to4, IPv4-compatible or mapped, is not a public address" guards `r_domain_vouch`.
- "an internal IPv4 written in any IPv6 form, NAT64, 6to4, IPv4-compatible or mapped, is not a public address" lives in "fkts/test/domain.test.ts".
- "recall finds an entity from a natural-language question that shares no word with its name" guards `r_compat_parity`.
- "recall finds an entity from a natural-language question that shares no word with its name" lives in "fkts/test/compat.test.ts".
- "semantic_search results carry age_days and stale like the base" guards `r_compat_parity`.
- "semantic_search results carry age_days and stale like the base" lives in "fkts/test/compat.test.ts".
- "a fractional proof_depth is refused" guards `r_compat_parity`.
- "a fractional proof_depth is refused" lives in "fkts/test/compat.test.ts".
- "the embedder embeds a book of mixed text lengths in bounded memory and finishes although writes land during its read" guards `r_compat_parity`.
- "the embedder embeds a book of mixed text lengths in bounded memory and finishes although writes land during its read" lives in "fkts/test/compat.test.ts".
- "update_assertion and delete_assertion answer within 100 ms and a read after a write within one second while writes keep arriving" guards `r_compat_parity`.
- "update_assertion and delete_assertion answer within 100 ms and a read after a write within one second while writes keep arriving" lives in "fkts/test/perf/compat.test.ts".
- "why agrees with ask for every literal ask returns, including conf" guards `r_compat_parity`.
- "why agrees with ask for every literal ask returns, including conf" lives in "fkts/test/compat.test.ts".
- "a second serve or stdio on a data directory another process holds refuses to start, names the holder and changes nothing" guards `r_single_writer`.
- "a second serve or stdio on a data directory another process holds refuses to start, names the holder and changes nothing" lives in "fkts/test/lock.test.ts".
- "eight concurrent local publishes through one serve are all admitted, in one chain, and the node records no fork of its own identity" guards `r_single_writer`.
- "eight concurrent local publishes through one serve are all admitted, in one chain, and the node records no fork of its own identity" lives in "fkts/test/lock.test.ts".
- "createAssertion requires asserted_by — 400 when missing, round-trips (with proof_depth) when present" guards `r_asserted_by`.
- "a node with a public URL admits an operator-signed local import sent to 127.0.0.1 and still refuses a signature made for another host" guards `r_public_url_local`.
- "a node with a public URL admits an operator-signed local import sent to 127.0.0.1 and still refuses a signature made for another host" lives in "fkts/test/access.test.ts".
- "a client registered dynamically completes authorize with the owner's secret, PKCE S256 and its redirect_uri, gets an access token, and lists tools over /mcp with it" guards `r_mcp_oauth`.
- "a client registered dynamically completes authorize with the owner's secret, PKCE S256 and its redirect_uri, gets an access token, and lists tools over /mcp with it" lives in "fkts/test/oauth.test.ts".
- "authorize without the owner's secret, with a wrong secret, with plain PKCE, with a redirect_uri other than the registered one, or a code redeemed twice or by another client, yields no token" guards `r_mcp_oauth`.
- "authorize without the owner's secret, with a wrong secret, with plain PKCE, with a redirect_uri other than the registered one, or a code redeemed twice or by another client, yields no token" lives in "fkts/test/oauth.test.ts".
- "a reused refresh token revokes its family, a revoked or expired access token gets 401, and an access token minted for another resource is refused" guards `r_mcp_oauth`.
- "a reused refresh token revokes its family, a revoked or expired access token gets 401, and an access token minted for another resource is refused" lives in "fkts/test/oauth.test.ts".
- "wrong secrets from one address lock that address only: the owner approves from another address meanwhile, and a forwarded address from a non-loopback peer is ignored" guards `r_oauth_lockout`.
- "wrong secrets from one address lock that address only: the owner approves from another address meanwhile, and a forwarded address from a non-loopback peer is ignored" lives in "fkts/test/oauth.test.ts".
- "a hundred and one wrong secrets from distinct IPv6 addresses in one /64 lock that /64 only, and the owner at a fresh address still approves after any number of wrong secrets from other addresses" guards `r_oauth_lockout`.
- "a hundred and one wrong secrets from distinct IPv6 addresses in one /64 lock that /64 only, and the owner at a fresh address still approves after any number of wrong secrets from other addresses" lives in "fkts/test/oauth.test.ts".
- "a write over OAuth without asserted_by is claimed by the approved client's name, and every read tool shows asserted_by and claimed_by on that edge" guards `r_claimed_author`.
- "a write over OAuth without asserted_by is claimed by the approved client's name, and every read tool shows asserted_by and claimed_by on that edge" lives in "fkts/test/oauth.test.ts".
- "recent_activity with and without a limit agrees on its first rows, and a write made now comes first in both" guards `r_recent_order`.
- "recent_activity with and without a limit agrees on its first rows, and a write made now comes first in both" lives in "fkts/test/recent.test.ts".
- "a second search on an unchanged book is answered within ten seconds, and a search after five new facts within ten seconds too" guards `r_search_latency`.
- "a second search on an unchanged book is answered within ten seconds, and a search after five new facts within ten seconds too" lives in "fkts/test/perf/search.test.ts".
- "an embedder whose embedding takes longer than the freshness window still has every request admitted" guards `r_search_latency`.
- "an embedder whose embedding takes longer than the freshness window still has every request admitted" lives in "fkts/test/search.test.ts".
- "graph_stats by default stays under 4 KB on the owner's book and its full form still matches the Enox breakdown" guards `r_stats_bounded`.
- "graph_stats by default stays under 4 KB on the owner's book and its full form still matches the Enox breakdown" lives in "fkts/test/stats.test.ts".
- "ask with an unquoted relation, a misspelt relation, an unknown predicate or an unknown perspective answers no rows with a note naming the cause and the nearest existing names" guards `r_empty_explains`.
- "ask with an unquoted relation, a misspelt relation, an unknown predicate or an unknown perspective answers no rows with a note naming the cause and the nearest existing names" lives in "fkts/test/empty.test.ts".
- "ask whose question is well formed but matches nothing answers no rows and no note" guards `r_empty_explains`.
- "ask whose question is well formed but matches nothing answers no rows and no note" lives in "fkts/test/empty.test.ts".
- "on an owner-sized book a misspelt relation and an unknown constant are answered with their note within one second" guards `r_empty_explains`.
- "on an owner-sized book a misspelt relation and an unknown constant are answered with their note within one second" lives in "fkts/test/perf/empty.test.ts".
- "update_assertion, delete_assertion and why accept either the Enox fact_id or the fact id ask returns, and add_assertion returns both" guards `r_one_fact_id`.
- "update_assertion, delete_assertion and why accept either the Enox fact_id or the fact id ask returns, and add_assertion returns both" lives in "fkts/test/retest.test.ts".
- "after delete_assertion the edge is gone from live and still in edge with confidence zero" guards `r_live_view`.
- "after delete_assertion the edge is gone from live and still in edge with confidence zero" lives in "fkts/test/retest.test.ts".
- "after update_node only the new description holds in live while the old one stays in edge" guards `r_live_view`.
- "after update_node only the new description holds in live while the old one stays in edge" lives in "fkts/test/retest.test.ts".
- "a grant replaced by a newer grant to the same grantee leaves exactly one grant in live" guards `r_live_view`.
- "a grant replaced by a newer grant to the same grantee leaves exactly one grant in live" lives in "fkts/test/retest.test.ts".
- "add_assertion that creates its target node leaves that node without a description and keeps the context on the edge" guards `r_edge_context_stays`.
- "add_assertion that creates its target node leaves that node without a description and keeps the context on the edge" lives in "fkts/test/retest.test.ts".
- "retract_node removes a node and its edges from explore, traverse, query_graph and live in one batch, and they remain in edge with confidence zero" guards `r_retract_node`.
- "retract_node removes a node and its edges from explore, traverse, query_graph and live in one batch, and they remain in edge with confidence zero" lives in "fkts/test/retest.test.ts".
- "delete_assertion retracts a fact asserted through assert under another perspective" guards `r_delete_any_perspective`.
- "delete_assertion retracts a fact asserted through assert under another perspective" lives in "fkts/test/retest.test.ts".
- "assert returns the batch digest, its chain position and every admitted fact id, and they match chain and ask" guards `r_assert_receipt`.
- "assert returns the batch digest, its chain position and every admitted fact id, and they match chain and ask" lives in "fkts/test/retest.test.ts".
- "the schema tool lists every predicate ask answers with its arity and every perspective present, and asking each listed predicate with its arity is never refused" guards `r_introspect`.
- "the schema tool lists every predicate ask answers with its arity and every perspective present, and asking each listed predicate with its arity is never refused" lives in "fkts/test/retest.test.ts".
- "wrong arity, a conjunction, a negation and a fact held only under another perspective each get one consistent explanation without engine internals" guards `r_query_errors`.
- "wrong arity, a conjunction, a negation and a fact held only under another perspective each get one consistent explanation without engine internals" lives in "fkts/test/retest.test.ts".
- "chain pages with a limit, semantic_search cuts descriptions to the cap, and why on an Enox edge answers once with the batch and claim of its axiom" guards `r_bounded_reads`.
- "chain pages with a limit, semantic_search cuts descriptions to the cap, and why on an Enox edge answers once with the batch and claim of its axiom" lives in "fkts/test/retest.test.ts".
- "tools/list holds no tool described as not offered, and re-adding a deleted edge answers restored" guards `r_tool_list_clean`.
- "tools/list holds no tool described as not offered, and re-adding a deleted edge answers restored" lives in "fkts/test/retest.test.ts".
- "two asks at the same head answer the same rows while writes land between them, and an ask at a head older than the node keeps is refused naming the oldest it keeps" guards `r_ask_at_revision`.
- "two asks at the same head answer the same rows while writes land between them, and an ask at a head older than the node keeps is refused naming the oldest it keeps" lives in "fkts/test/retest.test.ts".
- "ask since a digest answers only the facts admitted after it, and its cost on an owner-sized book grows with the new facts, not the log" guards `r_ask_since`.
- "ask since a digest answers only the facts admitted after it, and its cost on an owner-sized book grows with the new facts, not the log" lives in "fkts/test/perf/since.test.ts".
- "ask ordered by admission lists rows in the order their batches were admitted, the same after a restart" guards `r_admission_order`.
- "ask ordered by admission lists rows in the order their batches were admitted, the same after a restart" lives in "fkts/test/retest.test.ts".
- "two sessions that claim the same task at once each get an answer naming the same single winner, and no batch lands between a claim and its answer" guards `r_assert_then_ask`.
- "two sessions that claim the same task at once each get an answer naming the same single winner, and no batch lands between a claim and its answer" lives in "fkts/test/retest.test.ts".
- "a batch that names the head its author knew keeps it through admission, mirroring and a restart, and a forged head breaks the signature" guards `r_knew_head`.
- "a batch that names the head its author knew keeps it through admission, mirroring and a restart, and a forged head breaks the signature" lives in "fkts/test/retest.test.ts".
- "every tool shows times in one form, and a lease that expires by the node's admission times expires whatever time its writer claimed" guards `r_one_time`.
- "every tool shows times in one form, and a lease that expires by the node's admission times expires whatever time its writer claimed" lives in "fkts/test/retest.test.ts".
- "createAssertion requires asserted_by — 400 when missing, round-trips (with proof_depth) when present" lives in "personal-node/src/mcp/main-graph.test.ts".
- "ask answers a conjunction joining edge and conf, refuses an unbound negation with a note, and stops at the budget with the budget named" guards `r_conjunction`.
- "ask answers a conjunction joining edge and conf, refuses an unbound negation with a note, and stops at the budget with the budget named" lives in "fkts/test/retest.test.ts".
- "a rule in the owner's book derives a predicate that ask answers and why explains with that rule" guards `r_owner_rules`.
- "a rule in the owner's book derives a predicate that ask answers and why explains with that rule" lives in "fkts/test/retest.test.ts".
- "a rule that concludes a built-in predicate or exceeds the budget is refused at admission and stored facts and grants are unchanged" guards `r_owner_rules`.
- "a rule that concludes a built-in predicate or exceeds the budget is refused at admission and stored facts and grants are unchanged" lives in "fkts/test/retest.test.ts".
- "a rule written by a delegated session derives for the owner, and goes inert once that session is revoked" guards `r_owner_rules`.
- "a rule written by a delegated session derives for the owner, and goes inert once that session is revoked" lives in "fkts/test/retest.test.ts".
- "two exports of one perspective at the same head are byte-identical, and an export after a retraction no longer holds the retracted fact" guards `r_perspective_export`.
- "two exports of one perspective at the same head are byte-identical, and an export after a retraction no longer holds the retracted fact" lives in "fkts/test/retest.test.ts".
- "delete_assertion with an attribute fact's id names the node and attribute and points to update_node or retract_node" guards `r_attribute_delete_explains`.
- "delete_assertion with an attribute fact's id names the node and attribute and points to update_node or retract_node" lives in "fkts/test/retest.test.ts".
- "on an owner-sized book under a 1 GB heap, ten concurrent graph_stats, recall and ask calls while an embedder polls leave the node alive and answering, and graph_stats answers within 200 ms" guards `r_heap_headroom`.
- "on an owner-sized book under a 1 GB heap, ten concurrent graph_stats, recall and ask calls while an embedder polls leave the node alive and answering, and graph_stats answers within 200 ms" lives in "fkts/test/perf/headroom.test.ts".
- "two OAuth sessions write as two distinct identities delegated by the owner, neither can sign as the other or as the owner, and a revoked session can no longer write" guards `r_session_identity`.
- "two OAuth sessions write as two distinct identities delegated by the owner, neither can sign as the other or as the owner, and a revoked session can no longer write" lives in "fkts/test/sessions.test.ts".
- "a session token is refused for operator_token, the OAuth grant list and revocation, and after the owner's key rotates no session identity can write until approved again" guards `r_session_identity`.
- "a session token is refused for operator_token, the OAuth grant list and revocation, and after the owner's key rotates no session identity can write until approved again" lives in "fkts/test/sessions.test.ts".
- "a reader granted the owner's book reads what a session wrote while delegated, still reads it after the session is revoked, and a stranger reads none of it" guards `r_session_identity`.
- "a reader granted the owner's book reads what a session wrote while delegated, still reads it after the session is revoked, and a stranger reads none of it" lives in "fkts/test/sessions.test.ts".
- "a session that deletes an edge the owner or another session asserted removes it from live and from every Enox read alike, and conf shows it retired" guards `r_session_identity`.
- "a session that deletes an edge the owner or another session asserted removes it from live and from every Enox read alike, and conf shows it retired" lives in "fkts/test/sessions.test.ts".
- "a session's grant, export, delegation, trust or follow is refused at admission, a stranger it named reads nothing, and the owner's grant still works" guards `r_session_no_access_control`.
- "a session's grant, export, delegation, trust or follow is refused at admission, a stranger it named reads nothing, and the owner's grant still works" lives in "fkts/test/sessions.test.ts".
- "code: one engine keeps the owner's questions answered, its own rules over the JS model's, as files change" guards `r_code_questions`.
- "code: one engine keeps the owner's questions answered, its own rules over the JS model's, as files change" lives in "fkts/test/code.test.ts".
- "an executor over its CPU budget is stopped by the soft limit's SIGXCPU, not the hard limit's SIGKILL" guards `r_executors_off_read_path`.
- "an executor over its CPU budget is stopped by the soft limit's SIGXCPU, not the hard limit's SIGKILL" lives in "fkts/test/executor.test.ts".
- "a signed hook delivery becomes the node's facts and a rule over them an intent; a bad signature or an unknown hook is refused" guards `r_hook`.
- "a signed hook delivery becomes the node's facts and a rule over them an intent; a bad signature or an unknown hook is refused" lives in "fkts/test/hooks.test.ts".
- "a word written as a string is read into the library's atoms, from a book the library may read" guards `r_library_from_git`.
- "a word written as a string is read into the library's atoms, from a book the library may read" lives in "fkts/test/library-atom.test.ts".
- "a pull request waits for the owner: green, not a draft, mergeable; retired when it stops; kept when GitHub does not answer" guards `r_library_from_git`.
- "a pull request waits for the owner: green, not a draft, mergeable; retired when it stops; kept when GitHub does not answer" lives in "fkts/test/library-github.test.ts".
- "watch asks GitHub every poll and publishes only when what awaits changed" guards `r_library_from_git`.
- "watch asks GitHub every poll and publishes only when what awaits changed" lives in "fkts/test/library-github.test.ts".
- "a pull request labelled queue does not wait for the owner: the merge train lands it" guards `r_library_from_git`.
- "a pull request labelled queue does not wait for the owner: the merge train lands it" lives in "fkts/test/library-github.test.ts".
- "a landed pull request is a fact of the scan, and a rule over it wakes the routine once" guards `r_library_from_git`.
- "a landed pull request is a fact of the scan, and a rule over it wakes the routine once" lives in "fkts/test/library-wake.test.ts".
- "an executor of its own, with no fact yet, wakes on what the library says wake of" guards `r_library_from_git`.
- "an executor of its own, with no fact yet, wakes on what the library says wake of" lives in "fkts/test/library-wake.test.ts".
- "the scan maps Git into rules, an edit on the node goes to Git by an intent and leaves when Git holds it" guards `r_library_from_git`.
- "the scan maps Git into rules, an edit on the node goes to Git by an intent and leaves when Git holds it" lives in "fkts/test/library.test.ts".
- "a tree of books is kept from Git: each leaf directory a book with its parent's files, retired when gone, exported" guards `r_library_from_git`.
- "a tree of books is kept from Git: each leaf directory a book with its parent's files, retired when gone, exported" lives in "fkts/test/library.test.ts".
- "a lock left by the last life of this very process (a restarted container: same host, same pid) is stale; one this process holds is not" guards `r_single_writer`.
- "a lock left by the last life of this very process (a restarted container: same host, same pid) is stale; one this process holds is not" lives in "fkts/test/lock.test.ts".
- "an engine at its memory wall: 503 engine_out_of_memory and a health warning, never bad_query; answers again once memory is freed" guards `r_engine_memory_wall`.
- "an engine at its memory wall: 503 engine_out_of_memory and a health warning, never bad_query; answers again once memory is freed" lives in "fkts/test/memwall.test.ts".
- "mutant cut: two shards asked cannot hold 120 s of mutants under 45 s each; three are cut, heaviest first, each under it" guards `r_mutation_gate`.
- "mutant cut: two shards asked cannot hold 120 s of mutants under 45 s each; three are cut, heaviest first, each under it" lives in "fkts/test/mutants-cut.test.ts".
- "mutant cut: a file whose mutants weigh more than the cap is dealt out; one mutant over the cap is named" guards `r_mutation_gate`.
- "mutant cut: a file whose mutants weigh more than the cap is dealt out; one mutant over the cap is named" lives in "fkts/test/mutants-cut.test.ts".
- "a rule added, a rule retired, a grant given: the frame costs the rows that moved, flat in the rule world's N" guards `r_subscribe`.
- "a rule added, a rule retired, a grant given: the frame costs the rows that moved, flat in the rule world's N" lives in "fkts/test/perf/subscribe-rules.test.ts".
- "one fact's batch reaches a subscriber of a literal of N rows in time flat in N; 100 subscribers share one watch" guards `r_subscribe`.
- "one fact's batch reaches a subscriber of a literal of N rows in time flat in N; 100 subscribers share one watch" lives in "fkts/test/perf/subscribe.test.ts".
- "probe: chain over three pods; a new re-exporting file; a named re-export with rename; the middle of the chain deleted" guards `r_pods`.
- "probe: chain over three pods; a new re-exporting file; a named re-export with rename; the middle of the chain deleted" lives in "fkts/test/pods-probe.test.ts".
- "pods: the coordinator subscriber equals the whole world after a load, a local edit, a cross-file edit and a deletion" guards `r_pods`.
- "pods: the coordinator subscriber equals the whole world after a load, a local edit, a cross-file edit and a deletion" lives in "fkts/test/pods.test.ts".
- "pods: a pod that reaches its wall refuses, and the federation refuses to stand up, saying the wall" guards `r_pods`.
- "pods: a pod that reaches its wall refuses, and the federation refuses to stand up, saying the wall" lives in "fkts/test/pods.test.ts".
- "probe: twin rule texts, a retired rule under negation, a mixed batch" guards `r_owner_rules`.
- "probe: twin rule texts, a retired rule under negation, a mixed batch" lives in "fkts/test/rules-probe.test.ts".
- "an aggregate reads its literals from the books a rule names, a fact of the rules lives in its author's book" guards `r_owner_rules`.
- "an aggregate reads its literals from the books a rule names, a fact of the rules lives in its author's book" lives in "fkts/test/rules.test.ts".
- "a rule of a reader the owner granted reads what a session wrote; a rule of a stranger does not" guards `r_session_identity`.
- "a rule of a reader the owner granted reads what a session wrote; a rule of a stranger does not" lives in "fkts/test/sessions.test.ts".
- "a rule added, retired and switched on again, and a grant it reads by revoked, given and expired, reach a subscriber as deltas" guards `r_subscribe`.
- "a rule added, retired and switched on again, and a grant it reads by revoked, given and expired, reach a subscriber as deltas" lives in "fkts/test/subscribe-rules.test.ts".
- "an author's first rules: a world where there was none, its rows sent as added, saying the world was built whole" guards `r_subscribe`.
- "an author's first rules: a world where there was none, its rows sent as added, saying the world was built whole" lives in "fkts/test/subscribe-rules.test.ts".
- "a world the node must build anew (its rules ran out of their budget) sends its readers the answer whole, by whole, saying why" guards `r_subscribe`.
- "a world the node must build anew (its rules ran out of their budget) sends its readers the answer whole, by whole, saying why" lives in "fkts/test/subscribe-rules.test.ts".
- "a runaway rule of the owner is refused by the trial in a fork of the kept world, and the world and its subscribers are untouched" guards `r_owner_rules`.
- "a runaway rule of the owner is refused by the trial in a fork of the kept world, and the world and its subscribers are untouched" lives in "fkts/test/subscribe-rules.test.ts".
- "the rebuild oracle says no where ask says yes: a kept rule world that lost a rule behind the node's back" guards `r_subscribe`.
- "the rebuild oracle says no where ask says yes: a kept rule world that lost a rule behind the node's back" lives in "fkts/test/subscribe-rules.test.ts".
- "a subscriber to red(P, X) is sent the whole answer, then +2 on the update and −1 on an acceptance; the journal says why" guards `r_subscribe`.
- "a subscriber to red(P, X) is sent the whole answer, then +2 on the update and −1 on an acceptance; the journal says why" lives in "fkts/test/subscribe.test.ts".
- "a subscriber sees only what it may read: no grant, nothing; a grant, the rows; the grant expired, nothing again" guards `r_subscribe_access`.
- "a subscriber sees only what it may read: no grant, nothing; a grant, the rows; the grant expired, nothing again" lives in "fkts/test/subscribe.test.ts".
- "a view published in the owner's book is served as a page and its events are the literal's subscription" guards `r_view`.
- "a view published in the owner's book is served as a page and its events are the literal's subscription" lives in "fkts/test/subscribe.test.ts".
- "a request path that is not one single-slash absolute path is refused: the view page is never served under //host" guards `r_view_page_safe`.
- "a request path that is not one single-slash absolute path is refused: the view page is never served under //host" lives in "fkts/test/viewlink-attacks.test.ts".
- "the view page fetches only its own origin, from the view's owner and name, under a CSP that holds its own script" guards `r_view_page_safe`.
- "the view page fetches only its own origin, from the view's owner and name, under a CSP that holds its own script" lives in "fkts/test/viewlink-attacks.test.ts".
- "a link is bound to the view's definition: redefined, its open stream ends and the link opens nothing" guards `r_view_link`.
- "a link is bound to the view's definition: redefined, its open stream ends and the link opens nothing" lives in "fkts/test/viewlink-attacks.test.ts".
- "a revoke admitted while a link's stream opens always ends the stream" guards `r_view_link`.
- "a revoke admitted while a link's stream opens always ends the stream" lives in "fkts/test/viewlink-attacks.test.ts".
- "a revoke queued behind a link's open ends the stream, and one queued before refuses the open: no slot between check and registration" guards `r_view_link`.
- "a revoke queued behind a link's open ends the stream, and one queued before refuses the open: no slot between check and registration" lives in "fkts/test/viewlink-attacks.test.ts".
- "rotating the issuer's key ends its links' open streams" guards `r_view_link`.
- "rotating the issuer's key ends its links' open streams" lives in "fkts/test/viewlink-attacks.test.ts".
- "view_link takes the node's identity from an unauthenticated health only over loopback or HTTPS; otherwise --aud, which health must match" guards `r_view_link`.
- "view_link takes the node's identity from an unauthenticated health only over loopback or HTTPS; otherwise --aud, which health must match" lives in "fkts/test/viewlink-attacks.test.ts".
- "open streams are capped per link and per reader; a forged link is refused without waiting on the node's queue" guards `r_view_link`.
- "open streams are capped per link and per reader; a forged link is refused without waiting on the node's queue" lives in "fkts/test/viewlink-attacks.test.ts".
- "a link has one spelling: a non-canonical base64url of its claims or signature is refused" guards `r_view_link`.
- "a link has one spelling: a non-canonical base64url of its claims or signature is refused" lives in "fkts/test/viewlink-attacks.test.ts".
- "an identity document listing another identity's key is refused: a key signs for one identity only" guards `r_one_key_one_identity`.
- "an identity document listing another identity's key is refused: a key signs for one identity only" lives in "fkts/test/viewlink-attacks.test.ts".
- "a grantee's view link opens the view's stream with the grantee's rows only; another view, another node, expired, tampered, revoked links are refused; the link is never in a request line" guards `r_view_link`.
- "a grantee's view link opens the view's stream with the grantee's rows only; another view, another node, expired, tampered, revoked links are refused; the link is never in a request line" lives in "fkts/test/viewlink.test.ts".

## Что выводится

<a id="unchecked"></a>A requirement R is unchecked if R binds as a force F, unless R is checked.

<a id="underspecified"></a>A requirement R is underspecified either:
1. if R leaves open some question;
2. if R is unthreatened.

> Требование безопасности без названного противника — недоспецифицировано: оно
> описывает одну дверь, и реализация закрывает ровно её (r_key_change_loud,
> 2026-09-27: два отказа подряд). Противник формулируется как «кто, что может,
> чего добивается», а `says` — как инвариант над состоянием по ВСЕМ путям.

<a id="unthreatened"></a>A requirement R is unthreatened if R is of `security`, unless R resists some adversary.

<a id="unsourced"></a>A requirement R is unsourced if R says some text, unless R is stated in some document.

<a id="homeless"></a>A check C is homeless if C guards some requirement, unless C lives in some file.

<a id="ready"></a>A requirement R is ready if R is checked, unless R is underspecified.

<a id="checked"></a>A requirement R is checked if a check C guards R and C lives in some file.

<a id="unplanned"></a>A requirement R is unplanned if R is unchecked, unless R is to be checked by some text.

<a id="untyped"></a>A requirement R is untyped if R says some text, unless R is of some kind.

