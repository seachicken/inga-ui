import assert from 'node:assert';
import { test } from 'node:test';
import graph from './graph.js';

test('create graphs', () => {
  assert.deepStrictEqual(
    graph.create([
      {
        type: 'entrypoint',
        service: 'B',
        entrypoint: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/A.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'connection',
        entrypoint: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'A',
        entrypoint: {
          path: 'a/A.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
      },
    ]),
    [
      {
        type: 'entrypoint',
        service: 'A',
        innerConnections: [
          {
            entrypoint: {
              path: 'a/A.java', name: 'a', line: 1, offset: 1,
            },
            origins: [
              {
                path: 'a/B.java', name: 'a', line: 1, offset: 1,
              },
            ],
          },
        ],
        neighbours: [
          {
            type: 'connection',
            innerConnections: [
              {
                entrypoint: {
                  path: 'a/B.java', name: 'a', line: 1, offset: 1,
                },
                origin: {
                  path: 'b/B.java', name: 'a', line: 1, offset: 1,
                },
              },
            ],
            neighbours: [
              {
                type: 'entrypoint',
                service: 'B',
                innerConnections: [
                  {
                    entrypoint: {
                      path: 'b/B.java', name: 'a', line: 1, offset: 1,
                    },
                    origins: [
                      {
                        path: 'b/A.java', name: 'a', line: 1, offset: 1,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  );
});

test('create multiple graphs', () => {
  assert.deepStrictEqual(
    graph.create([
      {
        type: 'entrypoint',
        service: 'B',
        entrypoint: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/A.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'A',
        entrypoint: {
          path: 'a/A.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
      },
    ]),
    [
      {
        type: 'entrypoint',
        service: 'B',
        innerConnections: [
          {
            entrypoint: {
              path: 'b/B.java', name: 'a', line: 1, offset: 1,
            },
            origins: [
              {
                path: 'b/A.java', name: 'a', line: 1, offset: 1,
              },
            ],
          },
        ],
      },
      {
        type: 'entrypoint',
        service: 'A',
        innerConnections: [
          {
            entrypoint: {
              path: 'a/A.java', name: 'a', line: 1, offset: 1,
            },
            origins: [
              {
                path: 'a/B.java', name: 'a', line: 1, offset: 1,
              },
            ],
          },
        ],
      },
    ],
  );
});

test('create graphs with a common parent', () => {
  assert.deepStrictEqual(
    graph.create([
      {
        type: 'entrypoint',
        service: 'B',
        entrypoint: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/A.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'connection',
        entrypoint: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'A',
        entrypoint: {
          path: 'a/A.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'C',
        entrypoint: {
          path: 'c/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'c/A.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'connection',
        entrypoint: {
          path: 'a/C.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'c/B.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'A',
        entrypoint: {
          path: 'a/A.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'a/C.java', name: 'a', line: 1, offset: 1,
        },
      },
    ]),
    [
      {
        type: 'entrypoint',
        service: 'A',
        innerConnections: [
          {
            entrypoint: {
              path: 'a/A.java', name: 'a', line: 1, offset: 1,
            },
            origins: [
              {
                path: 'a/B.java', name: 'a', line: 1, offset: 1,
              },
              {
                path: 'a/C.java', name: 'a', line: 1, offset: 1,
              },
            ],
          },
        ],
        neighbours: [
          {
            type: 'connection',
            innerConnections: [
              {
                entrypoint: {
                  path: 'a/B.java', name: 'a', line: 1, offset: 1,
                },
                origin: {
                  path: 'b/B.java', name: 'a', line: 1, offset: 1,
                },
              },
            ],
            neighbours: [
              {
                type: 'entrypoint',
                service: 'B',
                innerConnections: [
                  {
                    entrypoint: {
                      path: 'b/B.java', name: 'a', line: 1, offset: 1,
                    },
                    origins: [
                      {
                        path: 'b/A.java', name: 'a', line: 1, offset: 1,
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: 'connection',
            innerConnections: [
              {
                entrypoint: {
                  path: 'a/C.java', name: 'a', line: 1, offset: 1,
                },
                origin: {
                  path: 'c/B.java', name: 'a', line: 1, offset: 1,
                },
              },
            ],
            neighbours: [
              {
                type: 'entrypoint',
                service: 'C',
                innerConnections: [
                  {
                    entrypoint: {
                      path: 'c/B.java', name: 'a', line: 1, offset: 1,
                    },
                    origins: [
                      {
                        path: 'c/A.java', name: 'a', line: 1, offset: 1,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  );
});

test('create graphs with related and orphan declarations', () => {
  assert.deepStrictEqual(
    graph.create([
      {
        type: 'entrypoint',
        service: 'B',
        entrypoint: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/A.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'connection',
        entrypoint: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'A',
        entrypoint: {
          path: 'a/A.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'B',
        entrypoint: {
          path: 'b/D.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/C.java', name: 'a', line: 1, offset: 1,
        },
      },
    ]),
    [
      {
        type: 'entrypoint',
        service: 'A',
        innerConnections: [
          {
            entrypoint: {
              path: 'a/A.java', name: 'a', line: 1, offset: 1,
            },
            origins: [
              {
                path: 'a/B.java', name: 'a', line: 1, offset: 1,
              },
            ],
          },
        ],
        neighbours: [
          {
            type: 'connection',
            innerConnections: [
              {
                entrypoint: {
                  path: 'a/B.java', name: 'a', line: 1, offset: 1,
                },
                origin: {
                  path: 'b/B.java', name: 'a', line: 1, offset: 1,
                },
              },
            ],
            neighbours: [
              {
                type: 'entrypoint',
                service: 'B',
                innerConnections: [
                  {
                    entrypoint: {
                      path: 'b/B.java', name: 'a', line: 1, offset: 1,
                    },
                    origins: [
                      {
                        path: 'b/A.java', name: 'a', line: 1, offset: 1,
                      },
                    ],
                  },
                  {
                    entrypoint: {
                      path: 'b/D.java', name: 'a', line: 1, offset: 1,
                    },
                    origins: [
                      {
                        path: 'b/C.java', name: 'a', line: 1, offset: 1,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  );
});

test('filter by files changed', () => {
  assert.deepStrictEqual(
    graph.findLeafPoss(graph.create([
      {
        type: 'entrypoint',
        service: 'B',
        entrypoint: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/A.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'connection',
        entrypoint: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'b/B.java', name: 'a', line: 1, offset: 1,
        },
      },
      {
        type: 'entrypoint',
        service: 'A',
        entrypoint: {
          path: 'a/A.java', name: 'a', line: 1, offset: 1,
        },
        origin: {
          path: 'a/B.java', name: 'a', line: 1, offset: 1,
        },
      },
    ])),
    [
      {
        path: 'b/A.java', name: 'a', line: 1, offset: 1,
      },
    ],
  );
});

test('find parent declarations', () => {
  assert.deepStrictEqual(
    graph.findParentDeclarationKeys(
      {
        path: 'b/A.java', name: 'a', line: 1, offset: 1,
      },
      [
        {
          type: 'entrypoint',
          service: 'A',
          innerConnections: [
            {
              entrypoint: {
                path: 'a/A.java', name: 'a', line: 1, offset: 1,
              },
              origins: [
                {
                  path: 'a/B.java', name: 'a', line: 1, offset: 1,
                },
                {
                  path: 'a/C.java', name: 'a', line: 1, offset: 1,
                },
              ],
            },
          ],
          neighbours: [
            {
              type: 'connection',
              innerConnections: [
                {
                  entrypoint: {
                    path: 'a/B.java', name: 'a', line: 1, offset: 1,
                  },
                  origin: {
                    path: 'b/B.java', name: 'a', line: 1, offset: 1,
                  },
                },
              ],
              neighbours: [
                {
                  type: 'entrypoint',
                  service: 'B',
                  innerConnections: [
                    {
                      entrypoint: {
                        path: 'b/B.java', name: 'a', line: 1, offset: 1,
                      },
                      origins: [
                        {
                          path: 'b/A.java', name: 'a', line: 1, offset: 1,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: 'connection',
              innerConnections: [
                {
                  entrypoint: {
                    path: 'a/C.java', name: 'a', line: 1, offset: 1,
                  },
                  origin: {
                    path: 'c/B.java', name: 'a', line: 1, offset: 1,
                  },
                },
              ],
              neighbours: [
                {
                  type: 'entrypoint',
                  service: 'C',
                  innerConnections: [
                    {
                      entrypoint: {
                        path: 'c/B.java', name: 'a', line: 1, offset: 1,
                      },
                      origins: [
                        {
                          path: 'c/A.java', name: 'a', line: 1, offset: 1,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    ),
    new Set([
      'a/A.java-a-1-1',
      'a/B.java-a-1-1',
      'b/B.java-a-1-1',
      'b/A.java-a-1-1',
    ]),
  );
});

test('group each file once when it is both impacted and changed', () => {
  const changed = { path: 'branch.go', name: 'changed', line: 42, offset: 1 };
  const impacted = { path: 'branch.go', name: 'caller', line: 50, offset: 1 };
  const other = { path: 'main.go', name: 'main', line: 10, offset: 1 };
  assert.deepEqual(graph.groupFileDeclarations([
    { entrypoint: impacted, origins: [changed] },
    { entrypoint: other, origins: [changed] },
  ]), {
    impacted: [{ path: 'main.go', declarations: [other] }],
    origins: [{ path: 'branch.go', declarations: [changed, impacted] }],
  });
});


test('show one connection when several entrypoints share a client origin', () => {
  const server = { path: 'users/Controller.java', name: 'get', line: 1, offset: 1 };
  const client = { path: 'api/Repository.java', name: 'get', line: 1, offset: 1 };
  const controller = { path: 'api/Controller.java', name: 'get', line: 1, offset: 1 };
  const changed = { path: 'users/Service.java', line: 1, offset: 1 };
  const connection = { type: 'connection', entrypoint: client, origin: server };
  const [api] = graph.create([
    { type: 'entrypoint', service: 'users', entrypoint: server, origin: changed },
    connection,
    { ...connection },
    { type: 'entrypoint', service: 'api', entrypoint: client, origin: client },
    { type: 'entrypoint', service: 'api', entrypoint: controller, origin: client },
  ]);
  assert.equal(api.service, 'api');
  assert.equal(graph.findParentDeclarationKeys(client, [api]).has(graph.getPosKey(controller)), true);
  assert.equal(api.neighbours.length, 1);
  assert.equal(api.neighbours[0].neighbours.length, 1);
  assert.equal(api.neighbours[0].neighbours[0].service, 'users');
  assert.deepStrictEqual(graph.groupFileDeclarations(api.innerConnections).origins.map((file) => file.path), ['api/Repository.java']);
});
