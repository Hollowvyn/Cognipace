import { expect, it, vi } from 'vitest'
import { createDriveBackupJob, driveBackupAlarmName } from './drive-backup-job'
import {
  createAlarmScheduler,
  type AlarmAdapter,
} from './scheduler/alarm-scheduler'

it('preserves a pending Chrome alarm across continuous edits and repairs a missing one after restart', async () => {
  const minDelay = 30_000
  const cap = 5 * 60_000
  let time = 0
  let due: number | null = null
  let alarm:
    | { name: string; scheduledTime: number; firesAt: number }
    | undefined
  let listener: Parameters<AlarmAdapter['onAlarm']>[0] | undefined
  const alarms: AlarmAdapter = {
    clear: () => {
      alarm = undefined
      return Promise.resolve(true)
    },
    create: (name, info) => {
      const scheduledTime = info.when ?? time + info.delayInMinutes! * 60_000
      alarm = {
        name,
        scheduledTime,
        firesAt: Math.max(scheduledTime, time + minDelay),
      }
      return Promise.resolve()
    },
    get: () => Promise.resolve(alarm),
    onAlarm: (callback) => {
      listener = callback
      return () => {
        listener = undefined
      }
    },
  }
  const service = {
    reconcile: (changed: boolean) => {
      if (changed) due = Math.min(time + minDelay, cap)
      return Promise.resolve(due)
    },
    runDue: vi.fn(() => {
      due = null
      return Promise.resolve(null)
    }),
  }
  function start() {
    const scheduler = createAlarmScheduler({ alarms })
    return { scheduler, job: createDriveBackupJob({ service, scheduler }) }
  }

  let worker = start()
  let wokeAt: number | undefined
  for (time = 0; time <= 10 * 60_000; time += 3_000) {
    if (time === 285_000) {
      worker.scheduler.dispose()
      alarm = undefined // Chrome can lose registered alarms on restart.
      worker = start()
      await worker.job.repaired()
      expect(alarm).toMatchObject({ scheduledTime: cap })
    }
    if (alarm && alarm.firesAt <= time) {
      alarm = undefined
      wokeAt = time
      await listener?.({ name: driveBackupAlarmName })
      break
    }
    await worker.job.changed()
  }
  expect(wokeAt).toBe(315_000)
  expect(service.runDue).toHaveBeenCalledOnce()
})
