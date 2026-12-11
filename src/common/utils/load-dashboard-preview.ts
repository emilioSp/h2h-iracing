// Loads the packaged dashboard preview once and cancels the request on cleanup.
type PreviewRequest<T> = {
  onData: (data: T) => void;
};

export const loadDashboardPreview = <T>({ onData }: PreviewRequest<T>) => {
  const controller = new AbortController();

  const loadPreview = async () => {
    const response = await fetch(`${import.meta.env.BASE_URL}preview.json`, {
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`Preview request failed: ${response.status}`);
    // JUSTIFICATION: The packaged preview was captured from this dashboard's SSE endpoint.
    const payload = (await response.json()) as { data: T };
    onData(payload.data);
  };

  loadPreview().catch((error: unknown) => {
    if (!controller.signal.aborted) console.error(error);
  });

  return () => controller.abort();
};
