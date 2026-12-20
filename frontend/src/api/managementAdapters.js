export function createManagementAdapters(client) {
  const get = async path => (await client.get(path)).data;
  const post = async (path, data) => (await client.post(path, data)).data;
  const patch = async (path, data) => (await client.patch(path, data)).data;
  const remove = async path => (await client.delete(path)).data;

  return {
    management: {
      addEvent: event => post('/events/', event),
      updateEvent: (id, event) => patch(`/events/${id}`, event),
      deleteEvent: id => remove(`/events/${id}`),
      updateTrip: (id, changes) => patch(`/events/trips/${id}`, changes),
      deleteTrip: id => remove(`/events/trips/${id}`),
      clearAll: () => remove('/events/all/clear'),
      listItems: id => get(`/events/trips/${id}/preparations`),
      addItem: (id, item) => post(`/events/trips/${id}/preparations`, item),
      updateItem: (id, changes) => patch(`/events/preparations/${id}`, changes),
      deleteItem: id => remove(`/events/preparations/${id}`)
    },
    favorites: {
      list: () => get('/location-favorites/'),
      add: data => post('/location-favorites/', data),
      update: (id, data) => patch(`/location-favorites/${id}`, data),
      remove: id => remove(`/location-favorites/${id}`)
    },
    transfer: {
      summary: () => get('/events/trips/summary'),
      async download({ format, detail, ids }) {
        if (!ids.length) throw new Error('Select a trip first');
        const { data } = await client.get('/events/export/enhanced', {
          params: { format, detail_level: detail, trip_ids: ids.join(',') },
          responseType: 'blob'
        });
        return data;
      },
      async template() {
        return (await client.get('/data/template.xlsx', { responseType: 'blob' })).data;
      },
      async routes(file, save = false, includeDuplicates = false) {
        const body = new FormData();
        body.append('file', file, file.name);
        return (await client.post('/data/routes', body, {
          params: { save, include_duplicates: includeDuplicates }, timeout: 60000
        })).data;
      },
      async importFile(file) {
        if (/\.csv$/i.test(file.name)) {
          const body = new FormData();
          body.append('file', file, file.name);
          return post('/data/csv', body);
        }
        if (!/\.json$/i.test(file.name)) throw new Error('JSON 또는 CSV 파일을 선택하세요.');
        const data = JSON.parse(await file.text());
        return post('/events/import', data);
      }
    }
  };
}
