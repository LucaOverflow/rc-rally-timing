<script lang="ts">
  import { page } from '$app/state'
  import type { stageTime } from '$lib/components/tables/stage-time/stage-time-row.svelte';
  import { getDurationMsFromStageTime, isStageTimeRunning } from '$lib/components/tables/utils'
  import * as StageTime from "$lib/components/tables/stage-time"
  import * as EventTime from "$lib/components/tables/event-time"
  import * as Tabs from "$lib/components/ui/tabs"
  import { pb } from '$lib/pb'
  import type { RecordModel } from 'pocketbase'
  import { onMount } from 'svelte'
  import { toast } from 'svelte-sonner'
  import { SvelteMap } from 'svelte/reactivity';

  let stages: RecordModel[] = $state([])
  let currentStageTab = $state('')

  let eventTimes = $state(new SvelteMap<string /* Stage ID */, SvelteMap<string /* Transponder */, stageTime>>)
  let overallOrder: string[] = $state([]) // Transponder ID

  onMount(() => {
    requestStages()
    requestEventTimes()
  })

  function requestStages () {
    pb.collection('stages').getFullList({
      filter: pb.filter('event = {:eventId}', {eventId: page.params.eventId})
    })
      .then((result: RecordModel[]) => {
        stages = result
        defaultSelectStage()
      })
      .catch(() => {
        toast.error("Couldn't load stages")
      })
  }

  function defaultSelectStage () {
    if (currentStageTab != '') {
      return
    }

    // 1. Select first active
    for (const stage of stages) {
      if (stage.active) {
        currentStageTab = stage.id
        return
      }
    }

    // 2. Select all
    currentStageTab = 'all'
  }

  function requestEventTimes () {
    const filter = pb.filter("stage.event = {:event}", {"event": page.params.eventId}) 

    pb.collection("stage_times").getFullList({
      filter: filter,
      expand: "start, stop, penalties, start.transponder.owner"
    })
      .then((result) => {
        parseEventTimes(result, "initialLoad")
      })
      .catch(() => {
        toast.error("Couldn't request Event Times")
      })
    
    pb.collection("stage_times").subscribe("*", (newRecord) => {
      parseEventTimes([newRecord.record], newRecord.action)
    }, {
      filter: filter,
      expand: "start, stop, penalties, start.transponder.owner"
    })
      .catch(() => {
        toast.error("Couldn't subscribe to Event Times")
      })
  }

  function parseEventTimes (newStageTimes: RecordModel[], action: string) {
    let bestTimesChanged = false
    for (const newStageTime of newStageTimes) {
      const stage: string = newStageTime.stage
      const transponder: string = newStageTime.expand?.start.transponder

      if (action == "delete") {
        deleteRecordFromEventTimes(stage, transponder, newStageTime)
        bestTimesChanged = true
        continue
      }

      if (!eventTimes.has(stage)) {
        eventTimes.set(stage, new SvelteMap<string, stageTime>)
      }
      const stageTimes = eventTimes.get(stage)
      if (stageTimes == undefined) {
        continue
      }

      if (!stageTimes.has(transponder)) {
        if (newStageTime.stop == '') {
          stageTimes.set(transponder, {running: newStageTime} as stageTime)
        } else {
          stageTimes.set(transponder, {
            last: newStageTime,
            best: newStageTime
          } as stageTime)
          bestTimesChanged = true
        }
        continue
      }

      const existingStageTimes = { ...stageTimes.get(transponder) } as stageTime

      if (isStageTimeRunning(newStageTime)) {
        existingStageTimes.running = newStageTime
      } else {
        existingStageTimes.last = newStageTime

        if (existingStageTimes.running?.id == newStageTime.id) {
          existingStageTimes.running = undefined
        }

        if (existingStageTimes.best == undefined) {
          existingStageTimes.best = newStageTime
          bestTimesChanged = true
        } else {
          if (getDurationMsFromStageTime(newStageTime) < getDurationMsFromStageTime(existingStageTimes.best)) {
            existingStageTimes.best = newStageTime
            bestTimesChanged = true
          }
        }
      }

      stageTimes.set(transponder, existingStageTimes)
    }

    if (bestTimesChanged) {
      sortStageTimesByBest()
      calculateOverallOrder()
    }
  }

  function sortStageTimesByBest () {
    for (let stageTimes of [ ...eventTimes ]) {
      stageTimes[1] = new SvelteMap(Array.from(stageTimes[1]).sort((a, b) => {
      if (a[1].best != undefined && b[1].best != undefined) {
        return getDurationMsFromStageTime(a[1].best).valueOf() - getDurationMsFromStageTime(b[1].best).valueOf()
      } else if (a[1].best == undefined && b[1].best == undefined) {
        return 0
      } else if (a[1].best != undefined) {
        return -1
      } else {
        return 1
      }
    }))
    eventTimes.set(stageTimes[0], stageTimes[1])
    }
  }

  function getAllParticipatingTransponder (): Set<string> {
    let allTransponder = new Set<string>
    for (const stageTimes of eventTimes.values()) {
      for (const transponder of stageTimes.keys()) {
        allTransponder.add(transponder)
      }
    }
    return allTransponder
  }

  function calculateOverallOrder () {
    let overallTimePerTransponder = new Map<string /* Transponder */, number /* Overall Time */>

    for (const stageTimes of eventTimes.values()) {
      for (const transponder of getAllParticipatingTransponder()) {
        let timeToAdd = 0

        if (stageTimes.has(transponder) && stageTimes.get(transponder)?.best != undefined) {
          timeToAdd = getDurationMsFromStageTime(stageTimes.get(transponder)?.best as RecordModel)
        } else {
          // If there is no best time we take the worst available time on the stage +30s (simple solution for now. Number not shown in UI. Only for ordering.)
          for (const time of stageTimes.values()) {
            if (time.best == undefined) {
              continue
            }

            const timeMs = getDurationMsFromStageTime(time.best)
            if (timeMs > timeToAdd) {
              timeToAdd = timeMs
            }
          }
          if (timeToAdd > 0) {
            timeToAdd += 30000
          }

          // Storing it locally so we can hackily show it.
          stageTimes.set(transponder, { dnfTimeMs: timeToAdd } as stageTime)
        }

        const currentTotal = overallTimePerTransponder.getOrInsert(transponder, 0)
        overallTimePerTransponder.set(transponder, currentTotal + timeToAdd)
      }
    }

    overallTimePerTransponder = new Map(Array.from(overallTimePerTransponder).sort((a, b) => {
      return a[1] - b[1]
    }))

    overallOrder = overallTimePerTransponder.keys().toArray()
  }

  function deleteRecordFromEventTimes (stage: string, transponder: string, recordToDelete: RecordModel) {
    const existingStageTime = { ...eventTimes.get(stage)?.get(transponder) } as stageTime

    if (existingStageTime == undefined) {
      return
    }

    if (existingStageTime.best?.id == recordToDelete.id) {
      existingStageTime.best = undefined
      // TODO Request new best
    }

    if (existingStageTime.last?.id == recordToDelete.id) {
      existingStageTime.last = undefined
      // TODO Request new last
    }

    if (existingStageTime.running?.id == recordToDelete.id) {
      existingStageTime.running = undefined
    }

    if (
      existingStageTime.best == undefined &&
      existingStageTime.last == undefined &&
      existingStageTime.running == undefined
    ) {
      eventTimes.get(stage)?.delete(transponder)
    } else {
      eventTimes.get(stage)?.set(transponder, existingStageTime)
    }
  }
</script>

<div class="ml-6 mr-6">
  <Tabs.Root bind:value={currentStageTab}>
    {#if stages.length > 0}
      <Tabs.List class="ml-auto overflow-x-auto scrollbar-none">
        {#each stages as stage}
          <Tabs.Trigger value={stage.id}>
            {#if stage.active}
              <div class="w-2 h-2 rounded-full" style="background-color: red"></div>
            {/if}
            {stage.name}
          </Tabs.Trigger>
        {/each}
        <Tabs.Trigger value="all">All</Tabs.Trigger>
      </Tabs.List>
    {/if}
  </Tabs.Root>
  
  {#if currentStageTab == "all"}
    <EventTime.Root stages={stages}>
      {#each overallOrder, index}
        <EventTime.Row position={index + 1} overallOrder={overallOrder} eventTimes={eventTimes} stages={stages} />
      {/each}
    </EventTime.Root>
  {:else}
    <StageTime.Root>
      {#each eventTimes.get(currentStageTab), index}
        <StageTime.Row position={index + 1} stageTimes={eventTimes.get(currentStageTab)} />
      {/each}
    </StageTime.Root>
  {/if}

</div>