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
