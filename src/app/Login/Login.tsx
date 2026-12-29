import { useLayoutEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { extraNextOrigins } from "../../lib/nextOrigins";
import { rememberNext } from "../../lib/signInHandoff";
import { Header } from "./Header";
import { Form } from "./Form";
import { loginErrorMessage } from "./loginError";
import styles from "./Login.module.scss";

const Login = ({ mode }: { mode: "login" | "signup" }) => {
  const [params] = useSearchParams();
  const next = params.get("next");
  const errorMessage = loginErrorMessage(params.get("error"));

  useLayoutEffect(() => {
    if (next !== null) rememberNext(window.sessionStorage, next, extraNextOrigins);
  }, [next]);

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
