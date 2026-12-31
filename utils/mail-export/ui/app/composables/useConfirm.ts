import ConfirmModal from "~/components/ConfirmModal.vue";

// A yes or no asked in a modal, resolved to true when confirmed.
export function useConfirm() {
  const overlay = useOverlay();
  const modal = overlay.create(ConfirmModal);

  async function confirm(title: string, color: "primary" | "error" = "primary") {
    const answer = await modal.open({ title, color }).result;
    return answer === true;
  }

  return { confirm };
}
