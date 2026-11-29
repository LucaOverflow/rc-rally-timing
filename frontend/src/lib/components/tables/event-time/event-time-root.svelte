<script lang="ts">
  import * as Table from "$lib/components/ui/table"
  import type { RecordModel } from 'pocketbase';

  let { children, stages: stages }: {children: any, stages: RecordModel[]} = $props();
</script>

<!-- Practice Table -->
<Table.Root>
  <Table.Header>
    <Table.Row>
      <Table.Head>Position</Table.Head>
      <Table.Head>Driver</Table.Head>
      {#each stages as stage}
        <Table.Head>{stage.name}</Table.Head>
      {/each}
      <Table.Head>Total</Table.Head>
      <Table.Head>Diff to Next</Table.Head>
      <Table.Head>Diff to 1st</Table.Head>
    </Table.Row>
  </Table.Header>
  <Table.Body>
    {@render children?.()}
  </Table.Body>
</Table.Root>