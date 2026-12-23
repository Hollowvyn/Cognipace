import { defineExtensionMessaging } from '@webext-core/messaging'
import type { ProtocolMap } from './messaging'

// Protocol types are erased. UI startup must not evaluate worker schemas,
// backup serializers or the scheduling engine just to send a message.
const messenger = defineExtensionMessaging<ProtocolMap>()
export const onMessage = messenger.onMessage.bind(messenger)
export const sendMessage = messenger.sendMessage.bind(messenger)
export type * from './messaging'
