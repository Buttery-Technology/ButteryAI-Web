import { useLayoutEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { extraNextOrigins } from "../../lib/nextOrigins";
import { clearTermsPending, syncNext } from "../../lib/signInHandoff";
import { Header } from "./Header";
import { Form } from "./Form";
import { loginErrorMessage } from "./loginError";
import styles from "./Login.module.scss";

const Login = ({ mode }: { mode: "login" | "signup" }) => {
  const [params] = useSearchParams();
  const next = params.get("next");
  const error = params.get("error");
  const errorMessage = loginErrorMessage(error);

  useLayoutEffect(() => {
    syncNext(window.sessionStorage, next, error, extraNextOrigins);
    if (error !== null) clearTermsPending(window.sessionStorage);
  }, [next, error]);

  return (
    <div className={styles.root}>
      <div className={styles.wrapper}>
        <div>
          <Header mode={mode} />
          {errorMessage && (
            <p className={styles.banner} role="alert">
              {errorMessage}
            </p>
          )}
          <Form mode={mode} />
        </div>
      </div>
    </div>
  );
};

export default Login;
