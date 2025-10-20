import { describe, expect, it, beforeEach } from "vitest";
import {
  principalCV,
  uintCV,
  stringAsciiCV,
  bufferCV,
  boolCV,
} from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const courier1 = accounts.get("wallet_1")!;
const courier2 = accounts.get("wallet_2")!;
const shipper1 = accounts.get("wallet_3")!;
const shipper2 = accounts.get("wallet_4")!;

describe("Courier Registry - Courier Registration", () => {
  it("should register a new courier successfully", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should prevent duplicate courier registration", () => {
    // First registration
    simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );

    // Second registration should fail
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );
    expect(result).toBeErr(uintCV(101)); // err-already-registered
  });

  it("should retrieve courier details after registration", () => {
    simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );

    const { result } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-courier-details",
      [principalCV(courier1)],
      courier1
    );

    expect(result).toBeTruthy();
    // Verify the courier is registered
    const { result: isRegistered } = simnet.callReadOnlyFn(
      "courier-registry",
      "is-courier-registered",
      [principalCV(courier1)],
      courier1
    );
    expect(isRegistered).toBeOk(boolCV(true));
  });

  it("should initialize courier with correct reputation score", () => {
    simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );

    const { result } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-courier-reputation",
      [principalCV(courier1)],
      courier1
    );

    expect(result).toBeUint(50); // min-initial-reputation
  });

  it("should initialize courier with zero jobs completed", () => {
    simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );

    const { result } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-courier-jobs-completed",
      [principalCV(courier1)],
      courier1
    );

    expect(result).toBeUint(0);
  });

  it("should increment total couriers counter", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-total-couriers",
      [],
      deployer
    );
    const beforeCount = (before as any).value;

    simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-total-couriers",
      [],
      deployer
    );
    const afterCount = (after as any).value;

    expect(afterCount).toBe(beforeCount + 1n);
  });
});

describe("Courier Registry - Shipper Registration", () => {
  it("should register a new shipper successfully", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "register-shipper",
      [principalCV(shipper1)],
      shipper1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should prevent duplicate shipper registration", () => {
    simnet.callPublicFn(
      "courier-registry",
      "register-shipper",
      [principalCV(shipper1)],
      shipper1
    );

    const { result } = simnet.callPublicFn(
      "courier-registry",
      "register-shipper",
      [principalCV(shipper1)],
      shipper1
    );
    expect(result).toBeErr(uintCV(101)); // err-already-registered
  });

  it("should retrieve shipper details after registration", () => {
    simnet.callPublicFn(
      "courier-registry",
      "register-shipper",
      [principalCV(shipper1)],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-shipper-details",
      [principalCV(shipper1)],
      shipper1
    );

    expect(result).toBeTruthy();
  });

  it("should initialize shipper with zero jobs posted", () => {
    simnet.callPublicFn(
      "courier-registry",
      "register-shipper",
      [principalCV(shipper1)],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-shipper-jobs-posted",
      [principalCV(shipper1)],
      shipper1
    );

    expect(result).toBeUint(0);
  });

  it("should increment total shippers counter", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-total-shippers",
      [],
      deployer
    );
    const beforeCount = (before as any).value;

    simnet.callPublicFn(
      "courier-registry",
      "register-shipper",
      [principalCV(shipper1)],
      shipper1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-total-shippers",
      [],
      deployer
    );
    const afterCount = (after as any).value;

    expect(afterCount).toBe(beforeCount + 1n);
  });
});

describe("Courier Registry - Job Tracking", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );
    simnet.callPublicFn(
      "courier-registry",
      "register-shipper",
      [principalCV(shipper1)],
      shipper1
    );
  });

  it("should increment courier jobs completed", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-courier-jobs-completed",
      [principalCV(courier1)],
      courier1
    );
    expect(before).toBeUint(0);

    simnet.callPublicFn(
      "courier-registry",
      "increment-courier-jobs",
      [principalCV(courier1)],
      courier1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-courier-jobs-completed",
      [principalCV(courier1)],
      courier1
    );
    expect(after).toBeUint(1);
  });

  it("should increment shipper jobs posted", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-shipper-jobs-posted",
      [principalCV(shipper1)],
      shipper1
    );
    expect(before).toBeUint(0);

    simnet.callPublicFn(
      "courier-registry",
      "increment-shipper-jobs",
      [principalCV(shipper1)],
      shipper1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-shipper-jobs-posted",
      [principalCV(shipper1)],
      shipper1
    );
    expect(after).toBeUint(1);
  });

  it("should fail to increment jobs for unregistered courier", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "increment-courier-jobs",
      [principalCV(courier2)],
      courier2
    );
    expect(result).toBeErr(uintCV(102)); // err-not-registered
  });

  it("should fail to increment jobs for unregistered shipper", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "increment-shipper-jobs",
      [principalCV(shipper2)],
      shipper2
    );
    expect(result).toBeErr(uintCV(102)); // err-not-registered
  });
});

describe("Courier Registry - Reputation Management", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "courier-registry",
      "register-courier",
      [principalCV(courier1)],
      courier1
    );
  });

  it("should update courier reputation successfully", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "update-courier-reputation",
      [principalCV(courier1), uintCV(100)],
      courier1
    );
    expect(result).toBeOk(boolCV(true));

    const { result: reputation } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-courier-reputation",
      [principalCV(courier1)],
      courier1
    );
    expect(reputation).toBeUint(100);
  });

  it("should prevent reputation exceeding maximum", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "update-courier-reputation",
      [principalCV(courier1), uintCV(1001)],
      courier1
    );
    expect(result).toBeErr(uintCV(103)); // err-invalid-reputation
  });

  it("should fail to update reputation for unregistered courier", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "update-courier-reputation",
      [principalCV(courier2), uintCV(100)],
      courier2
    );
    expect(result).toBeErr(uintCV(102)); // err-not-registered
  });

  it("should allow reputation to be set to zero", () => {
    const { result } = simnet.callPublicFn(
      "courier-registry",
      "update-courier-reputation",
      [principalCV(courier1), uintCV(0)],
      courier1
    );
    expect(result).toBeOk(boolCV(true));

    const { result: reputation } = simnet.callReadOnlyFn(
      "courier-registry",
      "get-courier-reputation",
      [principalCV(courier1)],
      courier1
    );
    expect(reputation).toBeUint(0);
  });
});
