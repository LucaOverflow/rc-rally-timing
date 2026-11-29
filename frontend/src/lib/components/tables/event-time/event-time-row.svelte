<script lang="ts">
  import type { stageTime } from '$lib/components/stage-time/stage-time-row.svelte';
  import type { SvelteMap } from 'svelte/reactivity';
  import * as Table from "$lib/components/ui/table"
  import { Badge } from '$lib/components/ui/badge';
  import { getDurationStringFromStageTime, getDriverNameFromTransponder, getDifferentiatorFromTransponder, getOverallDurationMsFromEventTime, formatMsToString, getOverallDiffToNextString, getOverallDiffToFirstString } from '../utils';
  import type { RecordModel } from 'pocketbase';

  let { position, overallOrder, eventTimes, stages }: {position: number, overallOrder: string[], eventTimes: SvelteMap<string /* Stage ID */, SvelteMap<string /* Transponder */, stageTime>>, stages: RecordModel[]} = $props()
  let transponder = $derived(overallOrder[position-1])
</script>

<Table.Row>
  <Table.Cell>{position}</Table.Cell>
  <Table.Cell>
    {getDriverNameFromTransponder(eventTimes, transponder)}
    {#if getDifferentiatorFromTransponder(eventTimes, transponder)}
      <Badge variant="secondary">{getDifferentiatorFromTransponder(eventTimes, transponder)}</Badge>
    {/if}
  </Table.Cell>
  {#each stages as stage}
    <Table.Cell>
      {#if eventTimes.get(stage.id)?.get(transponder)?.best != undefined}
        {getDurationStringFromStageTime(eventTimes.get(stage.id)?.get(transponder)?.best as RecordModel)}
      {:else}
        -
      {/if}
    </Table.Cell>
  {/each}
  <Table.Cell>{formatMsToString(getOverallDurationMsFromEventTime(eventTimes, transponder))}</Table.Cell>
  <Table.Cell>{getOverallDiffToNextString(eventTimes, overallOrder, position)}</Table.Cell>
  <Table.Cell>{getOverallDiffToFirstString(eventTimes, overallOrder, position)}</Table.Cell>
</Table.Row>