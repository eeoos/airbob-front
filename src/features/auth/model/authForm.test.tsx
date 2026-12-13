import { act, renderHook, waitFor } from "@testing-library/react";
import { AppError } from "../../../platform/http/errors";
import { useAuthForm, type AuthFormController } from "./authForm";
import type { AuthFormValues } from "./auth";

const validSignup = {
  nickname: "airbob",
  email: "guest@example.com",
  password: "password123",
  confirmPassword: "password123",
};

const fillForm = (controller: AuthFormController, values: AuthFormValues) => {
  controller.setField("nickname", values.nickname);
  controller.setField("email", values.email);
  controller.setField("password", values.password);
  controller.setField("confirmPassword", values.confirmPassword);
};

const rejectedBody = () =>
  new AppError({
    kind: "validation",
    code: "C001",
    message: "invalid",
    status: 400,
  });

describe("useAuthForm", () => {
  it("validates confirmation before invoking the signup command", async () => {
    const signup = vi.fn();
    const { result } = renderHook(() =>
      useAuthForm({ mode: "signup", signup }),
    );

    act(() => {
      fillForm(result.current, {
        ...validSignup,
        confirmPassword: "different123",
      });
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(signup).not.toHaveBeenCalled();
    expect(result.current.error).toBe("비밀번호가 일치하지 않습니다.");
  });

  it("retains form values and maps an exact auth error after failure", async () => {
    const login = vi
      .fn()
      .mockRejectedValue(
        new Error("이메일 또는 비밀번호가 올바르지 않습니다."),
      );
    const { result } = renderHook(() => useAuthForm({ mode: "login", login }));

    act(() => {
      fillForm(result.current, {
        ...validSignup,
        email: "wrong@example.com",
        password: "wrong-password",
      });
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.values.email).toBe("wrong@example.com");
    expect(result.current.values.password).toBe("wrong-password");
    expect(result.current.error).toBe(
      "이메일 또는 비밀번호가 올바르지 않습니다.",
    );
  });

  it("points at the email and password when the backend rejects the login body", async () => {
    const login = vi.fn().mockRejectedValue(rejectedBody());
    const { result } = renderHook(() => useAuthForm({ mode: "login", login }));

    act(() => fillForm(result.current, validSignup));
    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.error).toBe("이메일 또는 비밀번호를 확인해 주세요.");
  });

  it("keeps the general message when the backend rejects the signup body", async () => {
    const signup = vi.fn().mockRejectedValue(rejectedBody());
    const { result } = renderHook(() =>
      useAuthForm({ mode: "signup", signup }),
    );

    act(() => fillForm(result.current, validSignup));
    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.error).toBe("요청 처리 중 오류가 발생했습니다.");
  });

  it("shares one in-flight command across duplicate submissions", async () => {
    let resolveLogin!: () => void;
    const login = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLogin = resolve;
        }),
    );
    const { result } = renderHook(() => useAuthForm({ mode: "login", login }));

    act(() => {
      fillForm(result.current, validSignup);
    });

    let first!: Promise<boolean>;
    let second!: Promise<boolean>;
    act(() => {
      first = result.current.submit();
      second = result.current.submit();
    });

    expect(first).toBe(second);
    expect(login).toHaveBeenCalledTimes(1);
    expect(result.current.isLoading).toBe(true);

    await act(async () => resolveLogin());

    await expect(first).resolves.toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it.each(["M001", "M003"])(
    "maps login failure %s to one message that does not reveal whether the email exists",
    async (code) => {
      const login = vi.fn().mockRejectedValue({
        code,
        message: "raw backend message",
      });
      const { result } = renderHook(() =>
        useAuthForm({ mode: "login", login }),
      );

      act(() => fillForm(result.current, validSignup));
      await act(async () => {
        await result.current.submit();
      });

      expect(result.current.error).toBe(
        "이메일 또는 비밀번호가 일치하지 않습니다.",
      );
    },
  );

  it("allows retry when a command adapter throws before returning a promise", async () => {
    const login = vi
      .fn<(credentials: { email: string; password: string }) => Promise<void>>()
      .mockImplementationOnce(() => {
        throw new Error("동기 어댑터 실패");
      })
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useAuthForm({ mode: "login", login }));

    act(() => fillForm(result.current, validSignup));
    await act(async () => {
      await result.current.submit();
    });
    await act(async () => {
      await result.current.submit();
    });

    expect(login).toHaveBeenCalledTimes(2);
  });
});
