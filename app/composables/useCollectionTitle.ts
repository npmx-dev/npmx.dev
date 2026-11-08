/** Other atproto apps can write a blank name, which would leave links with no text. */
export function useCollectionTitle() {
  const { t } = useI18n()
  return (collection: { name: string }) => collection.name.trim() || t('collections.untitled')
}
