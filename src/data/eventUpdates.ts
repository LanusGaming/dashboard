import { useEffect } from 'react'
import { containerListQuery } from '../api/containers'
import { EventSchema, eventsStreamUrl } from '../api/events'
import { queryClient } from './queryClient'
import { openStream } from './streams'

// Keeps lists current: the events stream says what changed

// While the app is open, all events arrive (a few a minute, so no filter). They aren't kept here: each
// marks the lists it changes as outdated, and the lists on screen reload.
function onEvent(data: unknown) {
  const event = EventSchema.parse(data)
  if (event.source === 'docker.docker') {
    void queryClient.invalidateQueries({ queryKey: containerListQuery.queryKey })
  } else {
    void queryClient.invalidateQueries({ queryKey: ['/api/events'] }) // only plugin events are stored
  }
  if (event.state) {
    void queryClient.invalidateQueries({ queryKey: ['/api/states'] }) // a problem opened, repeated or ended
  }
}

// After a lost connection: whatever happened meanwhile is unknown, so everything reloads
function onReopen() {
  for (const queryKey of [containerListQuery.queryKey, ['/api/events'], ['/api/states']]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

// Keeps the events stream open while the calling component is on screen (the app frame)
export function useEventStream() {
  useEffect(() => {
    let wasConnected = false
    return openStream(eventsStreamUrl, [{ event: 'event', onMessage: onEvent }], (status) => {
      if (status === 'connected') {
        if (wasConnected) onReopen()
        wasConnected = true
      }
    })
  }, [])
}
