import type { RecordModel } from 'pocketbase'
import type { stageTime } from './stage-time/stage-time-row.svelte'
import type { SvelteMap } from 'svelte/reactivity'

export function getDriverName (stageTime: stageTime): string | undefined {
  if (stageTime.last != undefined) {
    if (stageTime.last.expand?.start?.expand?.transponder?.id) {
      if (stageTime.last.expand?.start?.expand?.transponder?.expand?.owner?.name) {
        return stageTime.last.expand.start.expand.transponder.expand.owner.name
      } else {
        return stageTime.last.expand.start.expand.transponder.id
      }
    }
  } else if (stageTime.running != undefined) {
    if (stageTime.running.expand?.start?.expand?.transponder?.id) {
      if (stageTime.running.expand?.start?.expand?.transponder?.expand?.owner?.name) {
        return stageTime.running.expand.start.expand.transponder.expand.owner.name
      } else {
        return stageTime.running.expand.start.expand.transponder.id
      }
    }
  }
}

export function getDriverNameFromTransponder(eventTimes: SvelteMap<string /* Stage ID */, SvelteMap<string /* Transponder */, stageTime>>, transponder: string): string | undefined {
  for (const stageTimes of eventTimes.values()) {
    if (stageTimes.has(transponder)) {
      const name = getDriverName(stageTimes.get(transponder) as stageTime)
      if (name == undefined) {
        continue
      } else {
        return name
      }
    }
  }
  return transponder
}

export function getDifferentiator (stageTime: stageTime): string | undefined {
  if (stageTime.last != undefined) {
    if (stageTime.last.expand?.start?.expand?.transponder?.id) {
      return stageTime.last.expand.start.expand.transponder.differentiator
    }
  } else if (stageTime.running != undefined) {
    if (stageTime.running.expand?.start?.expand?.transponder?.id) {
      return stageTime.running.expand.start.expand.transponder.differentiator
    }
  }
}

export function getDifferentiatorFromTransponder(eventTimes: SvelteMap<string /* Stage ID */, SvelteMap<string /* Transponder */, stageTime>>, transponder: string): string | undefined {
  for (const stageTimes of eventTimes.values()) {
    if (stageTimes.has(transponder)) {
      return getDifferentiator(stageTimes.get(transponder) as stageTime)
    }
  }
}

export function getDurationMsFromStageTime (stageTime: RecordModel): number {
  let stopTime_ms: number
  if (stageTime.stop == "") {
    stopTime_ms = Date.now()
  } else {
    stopTime_ms = stageTime.expand?.stop.timecode_ms
  }
  
  let penalty_ms = 0
  if (stageTime.penalties.length > 0) {
    for (const penalty of stageTime.expand?.penalties) {
      penalty_ms += penalty.duration_ms
    }
  }

  return (stopTime_ms - stageTime.expand?.start.timecode_ms) + penalty_ms
}

export function getOverallDurationMsFromEventTime (eventTimes: SvelteMap<string /* Stage ID */, SvelteMap<string /* Transponder */, stageTime>>, transponder: string): number {
  let totalMs = 0
  for (const stageTimes of eventTimes.values()) {
    if (stageTimes.has(transponder) && stageTimes.get(transponder)?.best != undefined) {
      totalMs += getDurationMsFromStageTime(stageTimes.get(transponder)?.best as RecordModel)
    } else if (stageTimes.get(transponder)?.dnfTimeMs != undefined) {
      totalMs += stageTimes.get(transponder)?.dnfTimeMs as number
    }
  }
  return totalMs
}

export function isStageTimeRunning (stageTime: RecordModel): boolean {
  return stageTime.stop == ""
}

export function formatMsToString (durationMs: number): string {
  let remainderMinutes = durationMs % 60000
  const minutes = ((durationMs - remainderMinutes) / 60000).toString().padStart(2, "0")
  
  let remainderSeconds = remainderMinutes % 1000
  const seconds = ((remainderMinutes - remainderSeconds) / 1000).toString().padStart(2, "0")

  const milliseconds = remainderSeconds.toPrecision(3).toString().padEnd(3, "0")

  return minutes + ":" + seconds + ":" + milliseconds
}

export function getDurationStringFromStageTime (stageTime: RecordModel): string {
  const duration = getDurationMsFromStageTime(stageTime)
  return formatMsToString(duration)
}

export function getDiffToNextString (
  stageTimes: SvelteMap<string /* Transponder */, stageTime> | undefined,
  stageTime: stageTime,
  position: number): string {
  if (position == 1) {
    return "-"
  }

  if (stageTime.best == undefined) {
    return "-"
  }

  const nextBestStageTime = stageTimes?.values().toArray()[position-2].best

  if (nextBestStageTime == undefined) {
    return "-"
  }

  const thisTime = getDurationMsFromStageTime(stageTime.best)
  const nextTime = getDurationMsFromStageTime(nextBestStageTime)

  return "+" + formatMsToString(thisTime - nextTime)
}

export function getOverallDiffToNextString (
  eventTimes: SvelteMap<string /* Stage ID */, SvelteMap<string /* Transponder */, stageTime>>,
  overallOrder: string[],
  position: number): string {
    if (position == 1) {
      return "-"
    }

    const thisTime = getOverallDurationMsFromEventTime(eventTimes, overallOrder[position-1])
    const nextTime = getOverallDurationMsFromEventTime(eventTimes, overallOrder[position-2])

    return "+" + formatMsToString(thisTime - nextTime)
  }

export function getDiffToFirstString (
  stageTimes: SvelteMap<string /* Transponder */, stageTime> | undefined,
  stageTime: stageTime,
  position: number): string {
  if (position == 1) {
    return "-"
  }

  if (stageTime.best == undefined) {
    return "-"
  }
  
  const FirstBestStageTime = stageTimes?.values().toArray()[0].best

  if (FirstBestStageTime == undefined) {
    return "-"
  }

  const thisTime = getDurationMsFromStageTime(stageTime.best)
  const firstTime = getDurationMsFromStageTime(FirstBestStageTime)

  return "+" + formatMsToString(thisTime - firstTime)
}

export function getOverallDiffToFirstString (
  eventTimes: SvelteMap<string /* Stage ID */, SvelteMap<string /* Transponder */, stageTime>>,
  overallOrder: string[],
  position: number) : string {
    if (position == 1) {
      return "-"
    }

    const thisTime = getOverallDurationMsFromEventTime(eventTimes, overallOrder[position-1])
    const firstTime = getOverallDurationMsFromEventTime(eventTimes, overallOrder[0])

    return "+" + formatMsToString(thisTime - firstTime)
  }