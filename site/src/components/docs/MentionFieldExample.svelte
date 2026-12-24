<script lang="ts">
  import { MentionField, type Mention } from "@codeatlasdev/ui";
  import { Stack } from "@codeatlasdev/ui";

  const people = [
    { id: "u1", label: "maria", hint: "Design" },
    { id: "u2", label: "joão", hint: "Support" },
    { id: "u3", label: "everyone", hint: "Notifies 12 people" },
  ];
  const variables = [{ id: "customer", label: "Customer name", hint: "{{customer}}" }];
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const find = (list: typeof variables, q: string) => list.filter((x) => fold(x.label).includes(fold(q)));

  let value = $state("");
  let mentions = $state<Mention[]>([]);
</script>

<Stack gap="3">
  <MentionField
    label="Comment"
    placeholder="Write a comment, @ to mention"
    description="@ mentions a person, {'{{'} inserts a variable."
    maxlength={280}
    counter
    maxMentions={3}
    bind:value
    bind:mentions
    triggers={[
      { char: "@", label: "People", items: (q) => find(people, q) },
      { char: "{{", label: "Variables", items: (q) => find(variables, q), insert: (v) => `{{${v.id}}}` },
    ]}
  />
  <p role="status">Mentioned: {mentions.map((m) => m.label).join(", ") || "nobody yet"}</p>
</Stack>
