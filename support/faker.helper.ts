import { faker } from '@faker-js/faker';

/** Domain of every address created by tests — easy to find and clean up. */
export const TEST_EMAIL_DOMAIN = 'example.test';

/** Dynamic test data. Every value is unique per call, so scenarios can run in parallel. */
export const FakerHelper = {
  /** `e2e+<uuid>@example.test` — never collides with real or seeded accounts. */
  email: () => `e2e+${faker.string.uuid()}@${TEST_EMAIL_DOMAIN}`,

  /** 16+ characters with mixed classes: passes any reasonable password policy. */
  password: () => `${faker.internet.password({ length: 12, memorable: false })}Aa1!`,

  fullName: () => faker.person.fullName(),

  /** A user to create through the API or a form. */
  user: () => ({
    name: faker.person.fullName(),
    email: FakerHelper.email(),
    password: FakerHelper.password(),
  }),

  word: () => faker.lorem.word(),
  uuid: () => faker.string.uuid(),
  number: (min = 1, max = 999) => faker.number.int({ min, max }),
};
