<script module>
  export interface stageTime {
    best: RecordModel | undefined,
    last: RecordModel | undefined,
    running: RecordModel | undefined,
    dnfTimeMs: number // Hack
  }
</script>

<script lang="ts">
  import type { RecordModel } from 'pocketbase'
  import { Badge } from '$lib/components/ui/badge'
  import * as Table from "$lib/components/ui/table"
  import type { SvelteMap } from 'svelte/reactivity'
  import { getDriverName, getDifferentiator, getDiffToFirstString, getDiffToNextString, getDurationStringFromStageTime } from '../utils';

  let { position, stageTimes }: {position: number, stageTimes: SvelteMap<string /* Transponder */, stageTime> | undefined} = $props()
  let stageTime = $derived(stageTimes?.values().toArray()[position-1] || {} as stageTime)
</script>


<Table.Row>
  <Table.Cell>{position}</Table.Cell>
  <Table.Cell>
    {getDriverName(stageTime)}
    {#if getDifferentiator(stageTime)}
      <Badge variant="secondary">{getDifferentiator(stageTime)}</Badge>
    {/if}
  </Table.Cell>
  <Table.Cell>
    {#if stageTime.best}
      {getDurationStringFromStageTime(stageTime.best)}
    {:else}
      -
    {/if}
  </Table.Cell>
  <Table.Cell>
    {#if stageTime.last}
      {getDurationStringFromStageTime(stageTime.last)}
    {:else}
      -
    {/if}
  </Table.Cell>
  <Table.Cell>{getDiffToNextString(stageTimes, stageTime, position)}</Table.Cell>
  <Table.Cell>{getDiffToFirstString(stageTimes, stageTime, position)}</Table.Cell>
</Table.Row>
