import { useState } from "react";
import { Button, HelperText, IconButton, List, Text } from "react-native-paper";
import { StyleSheet } from "react-native";
import { router } from "expo-router";
import { useTemperatureLogs, useDeleteTemperatureLog } from "../hooks/useBatches";
import { confirmDelete } from "../lib/confirm";
import { firstErrorMessage } from "../lib/errors";
import type { TemperatureLog } from "../api/types";

export default function TemperatureLogSection({ batchId, isOwner }: { batchId: number; isOwner: boolean }) {
  const { data, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useTemperatureLogs(batchId);
  const deleteMutation = useDeleteTemperatureLog(batchId);
  const [error, setError] = useState<string | null>(null);
  const readings = data?.pages.flatMap((page) => page.results) ?? [];
  const total = data?.pages[data.pages.length - 1]?.count ?? 0;

  async function handleDelete(id: number) {
    setError(null);
    try {
      await deleteMutation.mutateAsync(id);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }

  function askDelete(reading: TemperatureLog) {
    confirmDelete(
      "Delete reading?",
      `The ${reading.temperature}°F reading from ${reading.date} will be permanently deleted.`,
      () => handleDelete(reading.id)
    );
  }

  return (
    <List.Section title="Temperature log">
      {readings.map((reading) => (
        <List.Item
          key={reading.id}
          title={`${reading.date} — ${reading.temperature}°F`}
          description={reading.note || undefined}
          right={
            isOwner
              ? () => (
                  <IconButton
                    icon="delete"
                    accessibilityLabel={`Delete reading ${reading.date}`}
                    disabled={deleteMutation.isPending}
                    onPress={() => askDelete(reading)}
                  />
                )
              : undefined
          }
        />
      ))}
      {isError ? <HelperText type="error">Couldn't load the temperature log.</HelperText> : null}
      {hasNextPage ? (
        <>
          <Text variant="bodySmall" style={styles.count}>{`Showing ${readings.length} of ${total} readings`}</Text>
          <Button
            mode="text"
            onPress={() => fetchNextPage()}
            loading={isFetchingNextPage}
            disabled={isFetchingNextPage}
          >
            Load more
          </Button>
        </>
      ) : null}
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {isOwner ? (
        <Button mode="text" onPress={() => router.push(`/batches/${batchId}/add-temperature`)}>
          Log temperature
        </Button>
      ) : null}
    </List.Section>
  );
}

const styles = StyleSheet.create({
  count: { textAlign: "center" },
});
