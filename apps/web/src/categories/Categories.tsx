import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toMinor } from "@cflow/domain";
import { formatAmount } from "../format/index.js";
import { useLoaded } from "../dashboard/useLoaded.js";
import {
  CategoryApiError,
  httpCategoriesApi,
  type CategoriesApi,
  type CategoryItem,
  type CategoryPreview,
  type Mutation,
} from "./api.js";

// Categories screen (M6-01, docs/ux/screens/categories.md): the two-level tree for income and expenses with
// add, rename, re-parent, cancel with replacement, reactivate and delete of a never-used category. Every
// structural change shows its effect first (impact preview) and needs an explicit confirmation (D-045, D-046).
type Dialog =
  | { kind: "add"; parent: CategoryItem | null }
  | { kind: "rename"; item: CategoryItem }
  | { kind: "reparent"; item: CategoryItem }
  | { kind: "cancel"; item: CategoryItem }
  | { kind: "reactivate"; item: CategoryItem }
  | { kind: "delete"; item: CategoryItem };

const money = (value: string) => formatAmount(toMinor(BigInt(value)));

function PreviewTable({ preview }: { preview: CategoryPreview }) {
  const { t } = useTranslation();
  return (
    <Table data-testid="category-preview">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{t("categories.preview.category")}</Table.Th>
          <Table.Th>{t("categories.preview.year")}</Table.Th>
          <Table.Th>{t("categories.preview.before")}</Table.Th>
          <Table.Th>{t("categories.preview.after")}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {preview.sides.flatMap((side) =>
          side.years.map((y) => (
            <Table.Tr key={`${side.categoryId}-${y.year}`}>
              <Table.Td>{side.name}</Table.Td>
              <Table.Td>{y.year}</Table.Td>
              <Table.Td>{money(y.before)}</Table.Td>
              <Table.Td>{money(y.after)}</Table.Td>
            </Table.Tr>
          )),
        )}
      </Table.Tbody>
    </Table>
  );
}

function ActionDialog({
  dialog,
  items,
  kind: kindOf,
  api,
  onClose,
  onDone,
}: {
  dialog: Dialog;
  items: CategoryItem[];
  kind: "income" | "expense";
  api: CategoriesApi;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation();
  const item = dialog.kind === "add" ? null : dialog.item;
  const [name, setName] = useState(dialog.kind === "rename" ? dialog.item.name : "");
  const [target, setTarget] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [restoreRules, setRestoreRules] = useState(false);
  const [preview, setPreview] = useState<CategoryPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fail = (e: unknown) => setError(e instanceof CategoryApiError ? e.code : "failed");

  const choices = useMemo(() => {
    if (item === null) return [];
    if (dialog.kind === "reparent")
      return items.filter(
        (c) => c.parentId === null && !c.reserved && c.kind === item.kind && c.id !== item.parentId,
      );
    // Replacement: active, non-reserved sub categories of the same kind, not the category itself.
    return items.filter(
      (c) =>
        c.parentId !== null &&
        !c.reserved &&
        c.status === "active" &&
        c.kind === item.kind &&
        c.id !== item.id,
    );
  }, [dialog.kind, item, items]);

  const loadPreview = async (id: string) => {
    setTarget(id);
    setPreview(null);
    setError(null);
    if (item === null) return;
    try {
      setPreview(
        await api.preview(
          dialog.kind === "reparent"
            ? { op: "reparent", id: item.id, target: id }
            : { op: "cancel", id: item.id, target: id },
        ),
      );
    } catch (e) {
      fail(e);
    }
  };

  // The reactivation preview needs no choice: load it once the dialog opens.
  const reactivateId = dialog.kind === "reactivate" ? dialog.item.id : null;
  useEffect(() => {
    if (reactivateId === null) return;
    api
      .preview({ op: "reactivate", id: reactivateId })
      .then(setPreview)
      .catch((e: unknown) => setError(e instanceof CategoryApiError ? e.code : "failed"));
  }, [api, reactivateId]);

  const run = async (mutation: Mutation, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await api.mutate(mutation);
      onDone(message);
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  };

  const labelOf = (id: string | null) => items.find((c) => c.id === id)?.name ?? "";
  const rows = preview?.rowsAffected ?? 0;
  const ruleCount = preview?.rules.length ?? 0;
  const restorable = preview?.restorableRules?.length ?? 0;

  let title = "";
  let body: React.ReactNode = null;
  let confirm: React.ReactNode = null;

  if (dialog.kind === "add") {
    const parent = dialog.parent;
    title = t(parent ? "categories.add.sub" : "categories.add.parent");
    body = (
      <>
        <TextInput
          label={t("categories.field.name")}
          data-testid="category-name"
          value={name}
          dir="auto"
          onChange={(e) => setName(e.currentTarget.value)}
        />
        {parent ? (
          <Text size="sm">{t("categories.field.parent", { name: parent.name })}</Text>
        ) : null}
      </>
    );
    confirm = (
      <Button
        data-testid="category-confirm"
        loading={busy}
        disabled={name.trim() === ""}
        onClick={() =>
          void run(
            parent
              ? { op: "createSub", name, parentId: parent.id }
              : { op: "create", name, kind: kindOf },
            t("categories.done.added"),
          )
        }
      >
        {t("categories.add.confirm")}
      </Button>
    );
  } else if (dialog.kind === "rename") {
    title = t("categories.rename.title", { name: dialog.item.name });
    body = (
      <>
        <TextInput
          label={t("categories.field.name")}
          data-testid="category-name"
          value={name}
          dir="auto"
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Text size="sm">{t("categories.rename.effect")}</Text>
      </>
    );
    confirm = (
      <Button
        data-testid="category-confirm"
        loading={busy}
        disabled={name.trim() === ""}
        onClick={() =>
          void run({ op: "rename", id: dialog.item.id, name }, t("categories.done.renamed"))
        }
      >
        {t("categories.rename.confirm")}
      </Button>
    );
  } else if (dialog.kind === "reparent") {
    title = t("categories.reparent.title", { name: dialog.item.name });
    body = (
      <>
        <Select
          label={t("categories.reparent.pick")}
          data-testid="category-target"
          data={choices.map((c) => ({ value: c.id, label: c.name }))}
          value={target}
          onChange={(v) => v && void loadPreview(v)}
        />
        {preview ? (
          <>
            <Text data-testid="category-effect">
              {t("categories.reparent.effect", { count: rows })}
            </Text>
            <PreviewTable preview={preview} />
          </>
        ) : null}
      </>
    );
    confirm = (
      <Button
        data-testid="category-confirm"
        loading={busy}
        disabled={preview === null || target === null}
        onClick={() =>
          target &&
          void run(
            { op: "reparent", id: dialog.item.id, newParentId: target },
            t("categories.done.reparented", { count: rows }),
          )
        }
      >
        {t("categories.reparent.confirm", { count: rows })}
      </Button>
    );
  } else if (dialog.kind === "cancel") {
    title = t("categories.cancel.title", { name: dialog.item.name });
    body = (
      <>
        <Text size="sm">{t("categories.cancel.explain")}</Text>
        <Select
          label={t("categories.cancel.replacement")}
          data-testid="category-target"
          data={choices.map((c) => ({
            value: c.id,
            label: `${c.name} (${labelOf(c.parentId)})`,
          }))}
          value={target}
          onChange={(v) => v && void loadPreview(v)}
        />
        {preview ? (
          <>
            <Text data-testid="category-effect">
              {t("categories.cancel.rules", { count: ruleCount })}
            </Text>
            <PreviewTable preview={preview} />
            <TextInput
              label={t("categories.field.reason")}
              value={reason}
              dir="auto"
              onChange={(e) => setReason(e.currentTarget.value)}
            />
            <Checkbox
              data-testid="category-understood"
              label={t("categories.cancel.understood")}
              checked={understood}
              onChange={(e) => setUnderstood(e.currentTarget.checked)}
            />
          </>
        ) : null}
      </>
    );
    confirm = (
      <Button
        data-testid="category-confirm"
        loading={busy}
        disabled={preview === null || target === null || !understood}
        onClick={() =>
          target &&
          void run(
            {
              op: "cancel",
              id: dialog.item.id,
              replacementId: target,
              ...(reason ? { reason } : {}),
            },
            t("categories.done.cancelled"),
          )
        }
      >
        {t("categories.cancel.confirm", { name: dialog.item.name, count: ruleCount })}
      </Button>
    );
  } else if (dialog.kind === "reactivate") {
    title = t("categories.reactivate.title", { name: dialog.item.name });
    body = (
      <>
        {preview ? (
          <>
            <Text data-testid="category-effect">
              {t("categories.reactivate.effect", { count: rows })}
            </Text>
            <PreviewTable preview={preview} />
            {restorable > 0 ? (
              <Checkbox
                data-testid="category-restore-rules"
                label={t("categories.reactivate.restoreRules", { count: restorable })}
                checked={restoreRules}
                onChange={(e) => setRestoreRules(e.currentTarget.checked)}
              />
            ) : null}
            <Checkbox
              data-testid="category-understood"
              label={t("categories.cancel.understood")}
              checked={understood}
              onChange={(e) => setUnderstood(e.currentTarget.checked)}
            />
          </>
        ) : null}
      </>
    );
    confirm = (
      <Button
        data-testid="category-confirm"
        loading={busy}
        disabled={preview === null || !understood}
        onClick={() =>
          void run(
            { op: "reactivate", id: dialog.item.id, restoreRules },
            t("categories.done.reactivated"),
          )
        }
      >
        {t("categories.reactivate.confirm")}
      </Button>
    );
  } else {
    title = t("categories.delete.title", { name: dialog.item.name });
    body = <Text>{t("categories.delete.unused")}</Text>;
    confirm = (
      <Button
        color="red"
        data-testid="category-confirm"
        loading={busy}
        onClick={() => void run({ op: "delete", id: dialog.item.id }, t("categories.done.deleted"))}
      >
        {t("categories.delete.confirm")}
      </Button>
    );
  }

  return (
    <Modal opened onClose={onClose} title={title} data-testid="category-dialog">
      <Stack gap="sm">
        {body}
        {error ? (
          <Alert color="red" data-testid="category-error">
            {t(`categories.error.${error}`, { defaultValue: t("categories.error.failed") })}
          </Alert>
        ) : null}
        <Group justify="space-between">
          <Button variant="default" onClick={onClose}>
            {t("categories.dismiss")}
          </Button>
          {confirm}
        </Group>
      </Stack>
    </Modal>
  );
}

export function Categories({ api = httpCategoriesApi }: { api?: CategoriesApi }) {
  const { t } = useTranslation();
  const [version, setVersion] = useState(0);
  const loaded = useLoaded((signal) => api.list(signal), String(version));
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const items = useMemo(() => loaded.data ?? [], [loaded.data]);
  // The expense tab also carries the reserved system categories (unclassified, internal transfer).
  const visible = items.filter((c) =>
    kind === "income" ? c.kind === "income" : c.kind !== "income",
  );
  const parents = visible.filter((c) => c.parentId === null);

  const done = useCallback((text: string) => {
    setDialog(null);
    setMessage(text);
    setVersion((v) => v + 1);
  }, []);

  const rowActions = (c: CategoryItem) => (
    <Group gap={4} wrap="nowrap">
      <Button
        size="compact-xs"
        variant="subtle"
        data-testid={`rename-${c.name}`}
        onClick={() => setDialog({ kind: "rename", item: c })}
      >
        {t("categories.action.rename")}
      </Button>
      {c.parentId === null && !c.reserved ? (
        <Button
          size="compact-xs"
          variant="subtle"
          data-testid={`addsub-${c.name}`}
          onClick={() => setDialog({ kind: "add", parent: c })}
        >
          {t("categories.action.addSub")}
        </Button>
      ) : null}
      {c.parentId !== null && !c.reserved && c.status === "active" ? (
        <Button
          size="compact-xs"
          variant="subtle"
          data-testid={`reparent-${c.name}`}
          onClick={() => setDialog({ kind: "reparent", item: c })}
        >
          {t("categories.action.reparent")}
        </Button>
      ) : null}
      {c.parentId !== null && !c.reserved && c.status === "active" && c.deletable ? (
        <Button
          size="compact-xs"
          variant="subtle"
          color="red"
          data-testid={`delete-${c.name}`}
          onClick={() => setDialog({ kind: "delete", item: c })}
        >
          {t("categories.action.delete")}
        </Button>
      ) : null}
      {c.parentId !== null && !c.reserved && c.status === "active" && !c.deletable ? (
        <Button
          size="compact-xs"
          variant="subtle"
          data-testid={`cancel-${c.name}`}
          onClick={() => setDialog({ kind: "cancel", item: c })}
        >
          {t("categories.action.cancel")}
        </Button>
      ) : null}
      {c.status === "cancelled" ? (
        <Button
          size="compact-xs"
          variant="subtle"
          data-testid={`reactivate-${c.name}`}
          onClick={() => setDialog({ kind: "reactivate", item: c })}
        >
          {t("categories.action.reactivate")}
        </Button>
      ) : null}
    </Group>
  );

  const row = (c: CategoryItem, indent: boolean) => (
    <Table.Tr key={c.id} data-testid={`category-row-${c.name}`}>
      <Table.Td style={indent ? { paddingInlineStart: 32 } : undefined}>
        {c.name}
        {c.reserved ? (
          <Text span size="xs">
            {" "}
            {t("categories.reserved")}
          </Text>
        ) : null}
        {c.status === "cancelled" ? (
          <Text span size="xs" data-testid="category-cancelled-tag">
            {" "}
            {t("categories.cancelledTag", { name: c.replacementName ?? "" })}
          </Text>
        ) : null}
      </Table.Td>
      <Table.Td>{c.transactions}</Table.Td>
      <Table.Td>{c.rules}</Table.Td>
      <Table.Td>{c.approved}</Table.Td>
      <Table.Td>{rowActions(c)}</Table.Td>
    </Table.Tr>
  );

  const tree = parents.flatMap((p) => [
    row(p, false),
    ...visible.filter((c) => c.parentId === p.id && c.status === "active").map((c) => row(c, true)),
  ]);

  const head = (
    <Table.Thead>
      <Table.Tr>
        <Table.Th>{t("categories.col.name")}</Table.Th>
        <Table.Th>{t("categories.col.transactions")}</Table.Th>
        <Table.Th>{t("categories.col.rules")}</Table.Th>
        <Table.Th>{t("categories.col.approved")}</Table.Th>
        <Table.Th />
      </Table.Tr>
    </Table.Thead>
  );

  return (
    <Stack gap="md" data-testid="categories">
      <Group justify="space-between">
        <Title order={2}>{t("categories.title")}</Title>
        <Button data-testid="add-parent" onClick={() => setDialog({ kind: "add", parent: null })}>
          {t("categories.add.parent")}
        </Button>
      </Group>
      {message ? (
        <Alert
          color="green"
          withCloseButton
          onClose={() => setMessage(null)}
          data-testid="category-toast"
        >
          {message}
        </Alert>
      ) : null}
      {loaded.failed ? <Alert color="red">{t("categories.error.load")}</Alert> : null}
      <Tabs value={kind} onChange={(v) => setKind(v === "income" ? "income" : "expense")}>
        <Tabs.List>
          <Tabs.Tab value="expense">{t("categories.tab.expense")}</Tabs.Tab>
          <Tabs.Tab value="income">{t("categories.tab.income")}</Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <Table data-testid="category-tree">
        {head}
        <Table.Tbody>{tree}</Table.Tbody>
      </Table>
      <Title order={4}>{t("categories.cancelledList")}</Title>
      <Table data-testid="category-cancelled">
        {head}
        <Table.Tbody>
          {visible.filter((c) => c.status === "cancelled").map((c) => row(c, true))}
        </Table.Tbody>
      </Table>
      {dialog ? (
        <ActionDialog
          key={`${dialog.kind}-${dialog.kind === "add" ? (dialog.parent?.id ?? kind) : dialog.item.id}`}
          dialog={dialog}
          items={items}
          kind={kind}
          api={api}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      ) : null}
    </Stack>
  );
}
