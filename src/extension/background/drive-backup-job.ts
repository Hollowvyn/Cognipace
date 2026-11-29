import type { createDriveBackupService } from '@/features/sync/server/drive-backup-service'
import type { AlarmScheduler } from './scheduler/alarm-scheduler'

export const driveBackupAlarmName = 'drive-data-backup'

export function createDriveBackupJob({
  service,
  scheduler,
  onRun,
}: {
  service: Pick<
    ReturnType<typeof createDriveBackupService>,
    'reconcile' | 'runDue'
  >
  scheduler: Pick<
    AlarmScheduler,
    'register' | 'schedule' | 'clear' | 'scheduledTime'
  >
  onRun?: () => Promise<unknown>
}) {
  let scheduling: Promise<void> = Promise.resolve()

  function updateAlarm(readDue: () => Promise<number | null>) {
    const result = scheduling.then(async () => {
      const when = await readDue()
      if (when === null) await scheduler.clear(driveBackupAlarmName)
      // Recreating the same alarm can restart Chrome's minimum wait.
      else if ((await scheduler.scheduledTime(driveBackupAlarmName)) !== when)
        await scheduler.schedule(driveBackupAlarmName, { when })
    })
    scheduling = result.catch(() => {})
    return result
  }

  function armWatchdog() {
    // Wake after the current Chrome event could have been terminated.
    return scheduler.schedule(driveBackupAlarmName, { delayInMinutes: 6 })
  }

  scheduler.register({
    name: driveBackupAlarmName,
    async run() {
      try {
        await updateAlarm(async () => {
          // Keep a future wake-up if Chrome kills this one-shot job mid-upload.
          await armWatchdog()
          return service.runDue()
        })
        await onRun?.().catch(() => {})
      } catch {
        // Chrome alarms are one-shot. A transient local failure needs another
        // wake-up even when IndexedDB cannot persist a backoff timestamp yet.
        await scheduler
          .schedule(driveBackupAlarmName, { delayInMinutes: 1 })
          .catch(() => {})
      }
    },
  })

  return {
    repaired: () => updateAlarm(() => service.reconcile(false)),
    changed: () => updateAlarm(() => service.reconcile(true)),
    armWatchdog,
  }
}
